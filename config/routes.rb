Rails.application.routes.draw do
  root "transcriptions#index"

  resources :transcriptions, only: [ :index, :create, :show ] do
    member do
      post :generate_summary
    end
  end

  get "up" => "rails/health#show", as: :rails_health_check
end
