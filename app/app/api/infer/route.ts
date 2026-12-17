import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const apiUrl = process.env.INFERENCE_API_URL ?? "http://127.0.0.1:8000";
  const formData = await request.formData();

  try {
    const response = await fetch(`${apiUrl}/api/analyze`, {
      method: "POST",
      body: formData,
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { detail: "Inference API is unavailable. Start the FastAPI backend and try again." },
      { status: 503 },
    );
  }
}
