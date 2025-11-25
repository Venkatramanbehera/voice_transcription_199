class Transcription < ApplicationRecord
  validates :raw_content, presence: true

  def summarize!
    client = OpenAI::Client.new(access_token: ENV["OPENAI_ACCESS_TOKEN"])
    response = client.chat(
      parameters: {
        model: "gpt-3.5-turbo", # Or gpt-4
        messages: [
          { role: "system", content: "You are a helpful assistant. Summarize the following transcription into 3 concise bullet points." },
          { role: "user", content: self.raw_content }
        ],
        temperature: 0.7
      }
    )
    summary_text = response.dig("choices", 0, "message", "content")

    self.update!(summary: summary_text)
    summary_text
  end
end
