class TranscriptionsController < ApplicationController
  def index
    @transcriptions = Transcription.order(created_at: :desc).limit(5)
  end

  def create
    @transcription = Transcription.new(transcription_params)

    respond_to do |format|
      if @transcription.save
        format.json { render json: { id: @transcription.id, status: :created } }
      else
        format.json { render json: @transcription.errors, status: :unprocessable_entity }
      end
    end
  end

  def generate_summary
    @transcription = Transcription.find(params[:id])
    summary = @transcription.summarize!
    render json: { summary: summary }
  end

  private
  def transcription_params
    params.require(:transcription).permit(:raw_content)
  end
end
