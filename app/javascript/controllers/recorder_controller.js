import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
  static targets = [
    "startBtn",
    "stopBtn",
    "output",
    "status",
    "summaryContainer",
    "summaryOutput",
  ];
  static values = { apiKey: String };
  connect() {
    this.mediaRecorder = null;
    this.socket = null;
    this.finalTranscript = "";
  }

  async start() {
    if (!this.apiKeyValue) {
      alert("Deepgram API Key is missing in .env");
      return;
    }
    try {
      this.statusTarget.textContent = "Requesting mic access...";
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      this.socket = new WebSocket(
        "wss://api.deepgram.com/v1/listen?punctuate=true&smart_format=true&model=nova-2",
        ["token", this.apiKeyValue]
      );

      this.socket.onopen = () => {
        this.statusTarget.textContent = "Listening...";
        this.startBtnTarget.classList.add("hidden");
        this.stopBtnTarget.classList.remove("hidden");

        this.mediaRecorder = new MediaRecorder(stream, {
          mimeType: "audio/webm",
        });

        this.mediaRecorder.addEventListener("dataavailable", (event) => {
          if (event.data.size > 0 && this.socket.readyState === 1) {
            this.socket.send(event.data);
          }
        });

        this.mediaRecorder.start(250); // Send chunks every 250ms
      };

      this.socket.onmessage = (message) => {
        const received = JSON.parse(message.data);
        const transcript = received.channel?.alternatives[0]?.transcript;

        if (transcript && received.is_final) {
          this.finalTranscript += transcript + " ";
          this.outputTarget.textContent = this.finalTranscript;
        }
      };

      this.socket.onclose = () => {
        console.log("Socket closed");
      };

      this.socket.onerror = (error) => {
        console.error(error);
        this.statusTarget.textContent = "Error in connection";
      };
    } catch (error) {
      console.error(error);
      this.statusTarget.textContent = "Error accessing microphone";
    }
  }

  stop() {
    this.statusTarget.textContent = "Processing...";
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
      this.mediaRecorder.stream.getTracks().forEach((track) => track.stop());
    }
    if (this.socket) {
      this.socket.close();
    }

    this.startBtnTarget.classList.remove("hidden");
    this.stopBtnTarget.classList.add("hidden");

    this.saveToBackend();
  }

  async saveToBackend() {
    if (!this.finalTranscript.trim()) {
      this.statusTarget.textContent = "No speech detected.";
      return;
    }

    this.statusTarget.textContent = "Saving & Summarizing...";

    const csrfToken = document.querySelector('meta[name="csrf-token"]').content;

    try {
      const createRes = await fetch("/transcriptions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          transcription: { raw_content: this.finalTranscript },
        }),
      });

      const createData = await createRes.json();
      if (createRes.ok) {
        console.log("OKKK");
        this.fetchSummary(createData.id, csrfToken);
      } else {
        this.statusTarget.textContent = "Error saving.";
      }
    } catch (error) {
      console.error(e);
      this.statusTarget.textContent = "Network error.";
    }
  }

  async fetchSummary(id, token) {
    try {
      const res = await fetch(`/transcriptions/${id}/generate_summary`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
      });

      const data = await res.json();
      if (this.hasStatusTarget) this.statusTarget.textContent = "Done!";
      if (this.hasSummaryContainerTarget)
        this.summaryContainerTarget.classList.remove("hidden");
      if (this.hasSummaryOutputTarget)
        this.summaryOutputTarget.textContent = data.summary;

      this.finalTranscript = "";
    } catch (error) {
      if (this.hasStatusTarget)
        this.statusTarget.textContent = "Error fetching summary.";
    }
  }
}
