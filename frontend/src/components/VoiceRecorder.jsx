import { useRef, useState } from "react";
import { encodeWav } from "../utils/encodeWav";
import { postAudio } from "../services/transcription";

export function VoiceListener({ onCommand, setTextResponse }) {
  const vadRef = useRef(null);
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "listening" | "speaking"

  const toggleListening = async () => {
    // Pause if already running
    if (status === "listening" || status === "speaking") {
      await vadRef.current?.pause();
      setStatus("idle");
      return;
    }

    // Resume if already initialized
    if (vadRef.current) {
      await vadRef.current.start();
      setStatus("listening");
      return;
    }

    // First-time initialization on user click
    setStatus("loading");
    try {
      const myvad = await window.vad.MicVAD.new({
        startOnLoad: false,
        redemptionMs: 500,
        onnxWASMBasePath: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/",
        baseAssetPath: "https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.31/dist/",
        ortConfig: (ort) => {
          ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
        },
        onSpeechStart: () => setStatus("speaking"),
        onVADMisfire: () => setStatus("listening"),
        onSpeechEnd: async (audio) => {
          setStatus("listening");
          const wavBlob = encodeWav(audio, 16000);
          const formData = new FormData();
          formData.append("file", wavBlob, "utterance.wav");

          try {
            const data = await postAudio(formData);
            const script = data.text || "";
            setTextResponse(script);
            if (data.command) {
              onCommand(data.command);
            }
          } catch (err) {
            console.error("Transcription failed:", err);
          }
        },
      });

      vadRef.current = myvad;
      await myvad.start();
      setStatus("listening");
    } catch (err) {
      console.error("Failed to start VAD:", err);
      setStatus("idle");
    }
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
      <button onClick={toggleListening} disabled={status === "loading"}>
        {status === "loading" ? "Loading Voice Model..." : status === "idle" ? "Enable Always-On Listening" : "Stop Listening"}
      </button>
      <span>{status === "speaking" ? "🎙️ Hearing speech..." : status === "listening" ? "👂 Waiting for wake word..." : "⏸️ Muted"}</span>
    </div>
  );
}
