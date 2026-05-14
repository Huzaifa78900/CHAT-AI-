# Aura AI Voice Assistant 🌌🎙️

Welcome to **Aura AI Voice Assistant** (formerly built on Google AI Studio)! Aura is a state-of-the-art multimodal companion powered by Gemini. It features interactive voice and text dialogues, expressive text-to-speech output, real-time waveform visualizers, multiple conversational personalities, and dense cybernetic diagnostics inside a gorgeous "Vibrant Palette" theme interface.

---

## 🌟 Key Features

1. **Vocal Conversational Mechanics (Speech-to-Text):**
   * Uses browser native `SpeechRecognition` to let you talk to Aura completely hands-free.
   * A beautiful floating microphone triggers listening instantly.
   * Auto-submits your vocal queries to the Gemini stream processor.

2. **Expressive Vocal Synthesis (Text-to-Speech):**
   * Translates incoming textual responses into natural flowing vocals using the browser's `SpeechSynthesis` engines.
   * **Full Control Hub:** Adjust speed rates, pitch vocal tones, swap voice languages, mute output instantly, or halt speaking in the middle of a sentence.
   * Automatically strips markdown noise before speaking aloud so reading sounds fluid, natural, and warm.

3. **Responsive Soundfield Visualization:**
   * Dynamic `<canvas>` oscillator draws beautiful particle and wave visuals depending on state.
   * When **listening**, it requests browser audio permissions to draw your *actual voice sound levels*!
   * Handles blockers gracefully: If microphone access is denied or loaded over constrained iframes, it falls back to a gorgeous algorithmic wave simulation.

4. **Synthetic UI Sound Framework:**
   * Uses native oscillators (`AudioContext`) to synthesize mechanical beeps, chirping-up sound waves when listening starts, and double-ring bells when answers complete. No external asset loads required!

5. **Aura AI Personalities:**
   * Choose between **4 different companions** on the fly:
     * **Aura:** Warm, empathetic, and conversational friend.
     * **Axiom:** Precise, structural software engineer and analyst.
     * **Luna:** Calming, grounded, meditative counselor.
     * **Cosmo:** Energetic, funny, quote-loving buddy.
   * Swapping personalities swaps the ambient color halos, welcome prompts, and model instructions instantly.

6. **Cyberpunk "Vibrant Palette" Aesthetics:**
   * Deep cosmic space gradients, glass-morphic surfaces, responsive drawers, modal configuration triggers, and animated indicator badges.

7. **Pro Utilities:**
   * **Persistency:** Local storage backup keeps your chat logs and settings safe between reloads.
   * **Keyboard Shortcuts:** Built-in console hotkeys:
     * `Ctrl + Space` starts/stops voice listening.
     * `Ctrl + Shift + M` toggles vocal muting.
     * `Esc` terminates current reading instantly.
   * **Export Tools:** Download dialogue dialogues in Markdown format or JSON with one tap.

---

## ⚙️ Configuration Setup

### AI Studio Secrets Injection
Aura uses the official modern `@google/genai` client SDK to fetch streaming intelligence directly.
To run the assistant, make sure you configure your Google API Key:
1. Open the **Secrets** or **Settings** panel inside the Google AI Studio UI (top-right core menu).
2. Add a new variable: `GEMINI_API_KEY`.
3. Set your custom premium/free Google AI Studio API Key. The application is preset to bind to this secret automatically, streaming responses without complex backend setups!

---

## 🛠️ Running Locally

Follow these paths to compile and test the assistant locally:

```bash
# 1. Install dependencies
npm install

# 2. Run the development server
npm run dev
```

*The developer server boots exclusively on port 3000.*

---

## 📚 Deliverables Checklist
* [x] **Complete Project Tree Layout**
* [x] **State-of-the-art Reactive Web Interface (`src/App.tsx`)**
* [x] **Speech Vocal Synthesis (`src/hooks/useSpeech.ts`)**
* [x] **Procedural Synthesizer SFX (`src/hooks/useSoundEffects.ts`)**
* [x] **Soundfield Visualizer Canvas (`src/components/Waveform.tsx`)**
* [x] **Custom Markdown Stream Parser (`src/components/MarkdownParser.tsx`)**
* [x] **Typings and Config Settings (`src/types.ts`)**
* [x] **Gemini `@google/genai` Integration (`src/services/gemini.ts`)**
