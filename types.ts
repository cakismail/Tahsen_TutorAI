export enum LearningMode {
  BEGINNER = 'Tutor Speaking Pemula',
  ROLEPLAY = 'Role-play di Kelas',
  TEST = 'Tes Speaking Adaptif'
}

export interface TutorEvaluation {
  score: number;
  feedback_ar: string;
  feedback_id: string;
  correction: string;
  model_answer: string;
  next_question: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isFinal: boolean;
  timestamp: number;
  evaluation?: TutorEvaluation;
}

export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

export interface AudioVisualizerData {
  volume: number;
}