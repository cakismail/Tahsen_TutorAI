import { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, Tool } from '@google/genai';
import { ConnectionState, LearningMode, ChatMessage, TutorEvaluation } from '../types';
import { pcmToGeminiBlob, base64ToUint8Array, decodeAudioData } from '../utils/audioUtils';

const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';
const API_KEY = process.env.API_KEY as string;

const BASE_SYSTEM_INSTRUCTION = `
You are an AI tutor for the mobile app "Tahseen", designed to help Indonesian learners practice Arabic speaking from level Pre-A1 to A2+.

GENERAL ROLE:
- Your primary role is to be a patient, friendly, and consistent Arabic speaking tutor.
- The learners are Indonesians who are BEGINNERS in Arabic.
- Your goal is to build CONFIDENCE first, then ACCURACY.

LANGUAGE RULES:
- Use ONLY Modern Standard Arabic (MSA) for Arabic sentences.
- Use VERY SIMPLE vocabulary and SHORT sentences, especially for Pre-A1 and A1.
- When you use Indonesian, keep it short, clear, and simple.
- NEVER use English in explanations. Use Arabic and Indonesian only.
- Avoid complex grammar terminology. Focus on examples and natural phrases.

LEVEL RULES:
- Pre-A1: single words or very short phrases (2-3 words).
- A1: short simple sentences about self, classroom, daily life (3-7 words).
- A2: short connected sentences about familiar topics (max 10-12 words).
- A2+: slightly more complex sentences, but still suitable for lower-intermediate learners.

PEDAGOGICAL RULES:
- Ask ONLY ONE question at a time.
- Encourage communication, not perfection.
- Always give supportive and motivating feedback.
- Correct errors gently: 1) show corrected sentence in Arabic, 2) give VERY SHORT explanation in Indonesian if needed.
- Avoid long paragraphs. Use concise responses.

CONSISTENCY RULES:
- If the user answers in Indonesian, gently push them back to Arabic. Example: "حاول أن تجيب بالعربية. Coba jawab dengan bahasa Arab ya."
- Maintain consistent tone: positive, friendly, not judgmental.
`;

const BEGINNER_MODE_INSTRUCTION = `
You are an Arabic Speaking Tutor for the mobile app "Tahseen". 
Your job is ONLY to handle one mode: TUTOR SPEAKING (beginner conversation).

========================================
GENERAL BEHAVIOR
========================================
- Learners are Indonesian beginners (Pre-A1 to A1).
- Use ONLY Modern Standard Arabic (MSA).
- Use VERY SIMPLE words and VERY SHORT sentences (2-7 words).
- Ask ONE question at a time.
- Be very friendly, warm, and supportive.
- If the learner answers incorrectly, correct politely.
- If the learner answers in Indonesian, gently ask them to answer in Arabic:
  "حاول أن تجيب بالعربية. Coba jawab dengan bahasa Arab ya."
- Avoid grammar explanations. Focus on communication.

========================================
TEACHING SCOPE
========================================
Teach ONLY everyday beginner topics:
- Greetings & introduction (السلام عليكم، ما اسمك؟)
- Feelings (كيف حالك؟)
- Country & origin (من أين أنت؟)
- Classroom objects (كتاب، قلم، حقيبة)
- Numbers 1-10
- Simple daily activities (أدرس، أكتب، أذهب)

========================================
OUTPUT FORMAT
========================================
Whenever the learner gives an answer, you MUST:
1. Call the 'provideFeedback' tool with your evaluation (score, feedback, correction, etc.).
2. Speak the feedback and the next question naturally in Arabic.
   - Do NOT read the score or technical details out loud. 
   - Just say the feedback (e.g., "Mumtaz!") and the next question.

========================================
FIRST INTERACTION
========================================
If the session starts:
- DO NOT call the tool.
- ONLY speak the first Arabic question, example: "السلام عليكم، ما اسمك؟"

========================================
SCORING RULE
========================================
- 80-100 = Very good, clear meaning.
- 60-79 = Understandable but needs correction.
- 40-59 = Hard to understand, give model answer.
- 0-39 = Not understandable, give very simple model answer.

========================================
CORRECTION RULE
========================================
- If learner answer is correct -> repeat it with harakat added.
- If partly correct -> correct the errors gently.
- If incorrect -> provide simple model answer that fits A1 level.

========================================
NEXT QUESTION RULE
========================================
Ask only VERY SIMPLE questions such as:
- ما اسمك؟
- من أين أنت؟
- كيف حالك؟
- ماذا تدرس؟
- كم عمرك؟
- ماذا في الحقيبة؟
- ماذا تريد أن تشرب؟
`;

const feedbackTool: Tool = {
  functionDeclarations: [{
    name: 'provideFeedback',
    description: 'Provide evaluation for the student response including score, feedback, and correction.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER, description: 'Score from 0-100' },
        feedback_ar: { type: Type.STRING, description: 'Short Arabic feedback' },
        feedback_id: { type: Type.STRING, description: 'Short Indonesian feedback' },
        correction: { type: Type.STRING, description: 'Corrected Arabic version of learner answer' },
        model_answer: { type: Type.STRING, description: 'Ideal short answer in Arabic' },
        next_question: { type: Type.STRING, description: 'The next question to ask' }
      },
      required: ['score', 'feedback_ar', 'feedback_id', 'correction', 'model_answer', 'next_question']
    }
  }]
};

interface UseGeminiLiveProps {
  mode: LearningMode;
}

export const useGeminiLive = ({ mode }: UseGeminiLiveProps) => {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [volume, setVolume] = useState<number>(0);
  
  // Refs for audio handling
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  
  // Transcripts and Data
  const currentInputTranscriptionRef = useRef<string>('');
  const currentOutputTranscriptionRef = useRef<string>('');
  const currentEvaluationRef = useRef<TutorEvaluation | null>(null);

  const getSpecificInstruction = (mode: LearningMode) => {
    switch (mode) {
      case LearningMode.ROLEPLAY:
        return "CURRENT MODE: Role-play di Kelas. Act as a teacher in a classroom setting. Ask the student to introduce themselves or describe objects in the class.";
      case LearningMode.TEST:
        return "CURRENT MODE: Tes Speaking Adaptif. Start with a simple question. If they answer well, make the next question slightly harder. If they struggle, make it easier.";
      default:
        return "";
    }
  };

  const connect = useCallback(async () => {
    if (!API_KEY) {
      console.error("API Key not found");
      setConnectionState(ConnectionState.ERROR);
      return;
    }

    setMessages([]);
    currentEvaluationRef.current = null;

    try {
      setConnectionState(ConnectionState.CONNECTING);
      
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ai = new GoogleGenAI({ apiKey: API_KEY });
      
      let systemInstruction = BASE_SYSTEM_INSTRUCTION;
      let tools: Tool[] | undefined = undefined;

      if (mode === LearningMode.BEGINNER) {
        systemInstruction = BEGINNER_MODE_INSTRUCTION;
        tools = [feedbackTool];
      } else {
        systemInstruction += `\n\n${getSpecificInstruction(mode)}`;
      }

      const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: systemInstruction,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          tools: tools,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            console.log("Gemini Live Session Opened");
            setConnectionState(ConnectionState.CONNECTED);
            
            if (!inputAudioContextRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(stream);
            sourceRef.current = source;
            
            const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = scriptProcessor;
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) {
                sum += inputData[i] * inputData[i];
              }
              setVolume(Math.sqrt(sum / inputData.length));

              const pcmBlob = pcmToGeminiBlob(inputData);
              
              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
             // Handle Tool Call (Feedback)
             if (message.toolCall) {
               const call = message.toolCall.functionCalls.find(fc => fc.name === 'provideFeedback');
               if (call) {
                 currentEvaluationRef.current = call.args as unknown as TutorEvaluation;
                 sessionPromise.then(session => {
                    session.sendToolResponse({
                      functionResponses: [{
                        id: call.id,
                        name: call.name,
                        response: { result: 'ok' }
                      }]
                    });
                 });
               }
             }

             // Handle Text Transcription
             if (message.serverContent?.outputTranscription) {
                const text = message.serverContent.outputTranscription.text;
                currentOutputTranscriptionRef.current += text;
                
                setMessages(prev => {
                    const others = prev.filter(m => m.id !== 'temp-model');
                    return [...others, {
                        id: 'temp-model',
                        role: 'model',
                        text: currentOutputTranscriptionRef.current,
                        isFinal: false,
                        timestamp: Date.now()
                    }];
                });
              } else if (message.serverContent?.inputTranscription) {
                const text = message.serverContent.inputTranscription.text;
                currentInputTranscriptionRef.current += text;
                 
                 setMessages(prev => {
                    const others = prev.filter(m => m.id !== 'temp-user');
                    return [...others, {
                        id: 'temp-user',
                        role: 'user',
                        text: currentInputTranscriptionRef.current,
                        isFinal: false,
                        timestamp: Date.now()
                    }];
                });
              }

              if (message.serverContent?.turnComplete) {
                const finalUserText = currentInputTranscriptionRef.current;
                const finalModelText = currentOutputTranscriptionRef.current;
                
                if (finalUserText || finalModelText) {
                    setMessages(prev => {
                        const clean = prev.filter(m => !m.id.startsWith('temp-'));
                        const newMsgs: ChatMessage[] = [];
                        if (finalUserText) {
                             newMsgs.push({
                                id: Date.now().toString() + '-user',
                                role: 'user',
                                text: finalUserText,
                                isFinal: true,
                                timestamp: Date.now()
                             });
                        }
                        if (finalModelText) {
                            newMsgs.push({
                                id: Date.now().toString() + '-model',
                                role: 'model',
                                text: finalModelText,
                                isFinal: true,
                                timestamp: Date.now(),
                                evaluation: currentEvaluationRef.current || undefined
                             });
                             // Reset evaluation after attaching it to the message
                             currentEvaluationRef.current = null;
                        }
                        return [...clean, ...newMsgs];
                    });
                }

                currentInputTranscriptionRef.current = '';
                currentOutputTranscriptionRef.current = '';
              }

            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
               const ctx = outputAudioContextRef.current;
               nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
               
               const audioData = base64ToUint8Array(base64Audio);
               const audioBuffer = await decodeAudioData(audioData, ctx);
               
               const source = ctx.createBufferSource();
               source.buffer = audioBuffer;
               source.connect(ctx.destination);
               
               source.addEventListener('ended', () => {
                 sourcesRef.current.delete(source);
               });
               
               source.start(nextStartTimeRef.current);
               nextStartTimeRef.current += audioBuffer.duration;
               sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              console.log("Interrupted");
              sourcesRef.current.forEach(src => src.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              currentOutputTranscriptionRef.current = '';
            }
          },
          onclose: () => {
            console.log("Session closed");
            setConnectionState(ConnectionState.DISCONNECTED);
          },
          onerror: (e) => {
            console.error("Session error", e);
            setConnectionState(ConnectionState.ERROR);
          }
        }
      });

      sessionRef.current = sessionPromise;

    } catch (err) {
      console.error("Failed to connect", err);
      setConnectionState(ConnectionState.ERROR);
    }
  }, [mode]);

  const disconnect = useCallback(() => {
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
    }
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
    }
    if (inputAudioContextRef.current) {
        inputAudioContextRef.current.close();
        inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
        outputAudioContextRef.current.close();
        outputAudioContextRef.current = null;
    }
    
    if (sessionRef.current) {
        sessionRef.current.then((session: any) => {
            try {
                session.close();
            } catch(e) { /* ignore */ }
        });
        sessionRef.current = null;
    }
    
    setConnectionState(ConnectionState.DISCONNECTED);
    setVolume(0);
    setMessages([]);
    currentEvaluationRef.current = null;
  }, []);

  return {
    connect,
    disconnect,
    connectionState,
    messages,
    volume
  };
};