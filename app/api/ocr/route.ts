import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { canAccessProfile } from "@/lib/profileAccess";
import { extractStudyMaterial } from "@/lib/ai";
import { saveKidPage } from "@/lib/books";
import type { Grade } from "@/lib/db";

// Photos are sent here directly as multipart form data and never go to
// Firebase: only the extracted text is kept (study_materials.extracted_text),
// which keeps the app on the free Spark plan (Cloud Storage needs Blaze).
// On a computer with a books folder, the photo and text are also kept there
// as "Kids pages/<kid>/<date time> - <subject> - <title>" (lib/books.ts,
// ROADMAP P8a), for the parent to make questions from later.
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }
  const subject_id = field(form, "subject_id");
  const profile_id = field(form, "profile_id");
  const title = field(form, "title");
  const volume_tag = field(form, "volume_tag");
  const image = form.get("image");
  if (!subject_id || !profile_id || !title || !volume_tag || !(image instanceof Blob)) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (!image.type.startsWith("image/")) {
    return NextResponse.json({ error: "Please upload an image file" }, { status: 400 });
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "That photo is too large (max 8 MB)" }, { status: 413 });
  }

  const adminDb = getAdminDb();
  const profileSnap = await adminDb.collection("profiles").doc(profile_id).get();
  if (!profileSnap.exists || !canAccessProfile(profileSnap.data(), session.user.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const grade = profileSnap.data()?.grade as Grade;

  const subjectSnap = await adminDb.collection("subjects").doc(subject_id).get();
  const subjectName = (subjectSnap.data()?.name as string) ?? "General";

  const mimeType = image.type;
  const imageBytes = Buffer.from(await image.arrayBuffer());
  const base64Image = imageBytes.toString("base64");

  const extractedText = await extractStudyMaterial({ base64Image, mimeType, grade, subjectName });

  const docRef = await adminDb.collection("study_materials").add({
    subject_id,
    profile_id,
    title,
    volume_tag,
    extracted_text: extractedText,
    created_at: FieldValue.serverTimestamp(),
  });

  saveKidPage({
    grade,
    kidName: (profileSnap.data()?.name as string) ?? "kid",
    subjectName,
    title,
    volumeTag: volume_tag,
    extractedText,
    image: imageBytes,
    mimeType,
    studyMaterialId: docRef.id,
  });

  return NextResponse.json({ study_material_id: docRef.id, extracted_text: extractedText });
}
