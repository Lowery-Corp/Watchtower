import { api } from "./api";

function transcribeEndpoint() {
  const base = `/api/v1/whispr/transcribe`;
  return base;
}

export async function postAudio(audioFormData) {
  try {
    return await api(transcribeEndpoint(), {
      method: "POST",
      body: audioFormData,
    });
  } catch (error) {
    console.error("Error posting audio:", error);
    throw error;
  }
}
