import "./ChatWindow.css";
import Chat from "./Chat.jsx";
import { MyContext } from "./MyContext.jsx";
import { useContext, useEffect, useState, useRef } from "react";
import { ScaleLoader } from "react-spinners";
import { useNavigate } from "react-router-dom";
import ProfileCard from "./ProfileCard.jsx";
import SettingsModal from "./SettingsModal.jsx";
import api, { setAccessToken } from "./services/api";
import { getModeIcon, getModeAccent } from "./modeIcons.js";


export default function ChatWindow() {
  const {
    prompt,
    setPrompt,
    reply,
    setReply,
    currThreadId,
    setPrevChats,
    newChat,
    setNewChat,
    allThreads,
    setAllThreads,
    selectedMode,
    setSelectedMode,
    availableModes,
    setIsAuthenticated,
    theme,
    toggleTheme,
  } = useContext(MyContext);

  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState("appearance");
  const [isRecording, setIsRecording] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [modeUpdating, setModeUpdating] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const pendingUserMessageRef = useRef(null);
  const activeThreadIdRef = useRef(currThreadId);
  const navigate = useNavigate();

  useEffect(() => {
    activeThreadIdRef.current = currThreadId;
  }, [currThreadId]);

  // Handle responsive behavior
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isExistingThread = !newChat && allThreads.some((t) => t.threadId === currThreadId);

  const activeModeObj =
    availableModes.find((m) => m.id === selectedMode) || {
      id: selectedMode || "general",
      name: "General Assistant",
    };
  const activeModeIcon = getModeIcon(activeModeObj.id);
  const activeModeAccent = getModeAccent(activeModeObj.id);

  const handleModeChange = async (e) => {
    const nextMode = e.target.value;
    if (!nextMode || nextMode === selectedMode || loading || modeUpdating) return;

    if (!isExistingThread) {
      // New conversation: mode will be saved on the thread with its first message
      setSelectedMode(nextMode);
      return;
    }

    // Existing conversation: validate and persist on backend BEFORE using for subsequent messages
    setModeUpdating(true);
    try {
      const { data } = await api.patch(`/api/thread/${currThreadId}/mode`, {
        mode: nextMode,
      });
      const savedMode = data?.mode || nextMode;
      setSelectedMode(savedMode);
      setAllThreads((prev) =>
        prev.map((t) =>
          t.threadId === currThreadId ? { ...t, mode: savedMode } : t
        )
      );
    } catch (err) {
      console.error("Failed to update thread mode:", err);
      alert(err.response?.data?.error || "Failed to switch AI mode.");
    } finally {
      setModeUpdating(false);
    }
  };

  const fetchAIReply = async (messageText) => {
    const cleanMessage = (messageText || "").trim();
    if (!cleanMessage || loading || modeUpdating) return;

    const requestThreadId = currThreadId;
    const creatingThread = !isExistingThread;
    pendingUserMessageRef.current = {
        threadId: requestThreadId,
        content: cleanMessage,
    };
    setPrompt("");
    setReply(null);
    setLoading(true);
    setNewChat(false);

    try {
        const payload = {
            message: cleanMessage,
            threadId: requestThreadId,
        };
        if (creatingThread) {
            payload.mode = selectedMode;
        }

        const { data } = await api.post("/api/chat", payload);

        const resolvedMode = data?.mode || selectedMode;

        if (creatingThread) {
            const titleSnippet = cleanMessage.substring(0, 30);
            const threadTitle = cleanMessage.length > 30 ? `${titleSnippet}...` : titleSnippet;
            setAllThreads((prev) => {
                if (prev.some((t) => t.threadId === requestThreadId)) return prev;
                return [
                    { threadId: requestThreadId, title: threadTitle, mode: resolvedMode },
                    ...prev,
                ];
            });
        }

        // Only update the visible chat pane if user is still viewing this same thread
        if (activeThreadIdRef.current === requestThreadId) {
            setSelectedMode(resolvedMode);
            setReply(data.reply);
        } else {
            pendingUserMessageRef.current = null;
        }
    }
    catch (err) {
        console.error(err);
        pendingUserMessageRef.current = null;
        if (activeThreadIdRef.current === requestThreadId) {
            setPrompt(cleanMessage);
            if (creatingThread) setNewChat(true);
        }
        const status = err.response?.status;
        if (status === 401) {
            alert("Your session has expired. Please log in again.");
            setAccessToken(null);
            setIsAuthenticated(false);
            navigate("/login");
        } else if (status === 429) {
            alert(err.response?.data?.error || "Rate limit exceeded. Please wait a moment.");
        } else if (status === 400 || status === 502) {
            alert(err.response?.data?.error || "Failed to process your request.");
        } else {
            alert("Failed to connect to AI.");
        }
    }
    finally {
        setLoading(false);
    }
};

  const getReply = () => fetchAIReply(prompt);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/wav" });
        handleAudioUpload(audioBlob);
      };
      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Microphone Error:", err);
      alert("Could not access microphone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };
  const handleAudioUpload = async (blob) => {
    setLoading(true);

    const formData = new FormData();
    formData.append(
        "audio",
        blob,
        "user_speech.wav"
    );

    try {
        const { data } = await api.post(
            "/api/transcribe",
            formData,
            {
                headers: {
                    "Content-Type":
                    "multipart/form-data"
                }
            }
        );

        if (data.transcript) {
            setPrompt(data.transcript);
            await fetchAIReply(
                data.transcript
            );
        }
    }
    catch (err) {
        console.error(err);
    }
    finally {
        setLoading(false);
    }
};

  useEffect(() => {
    const pending = pendingUserMessageRef.current;
    if (reply && pending && pending.threadId === activeThreadIdRef.current) {
      pendingUserMessageRef.current = null;
      setPrevChats((prev) => [
        ...prev,
        { role: "user", content: pending.content, mode: selectedMode },
        { role: "assistant", content: reply, mode: selectedMode },
      ]);
    }
  }, [reply, selectedMode, setPrevChats]);

  const handleLogOut = async () => {

    try {

        await api.post("/logout");

    } catch (err) {

        console.log(err);

    }
    pendingUserMessageRef.current = null;
    setPrompt("");
    setReply(null);
    setSelectedMode("general");
    setAccessToken(null);

    setIsAuthenticated(false);

    navigate("/login");

    };

  return (
    <div className="chatWindow">
      <nav className="navbar">
        {/* Placeholder for left-side brand/title if needed */}
        <div className="nav-left">
          <div className="header-mode-badge" style={{ "--mode-accent": activeModeAccent }}>
            <span className="header-mode-icon">
              <i className={`fa-solid ${activeModeIcon}`}></i>
            </span>
            <span className="header-mode-name">{activeModeObj.name}</span>
            <span className="header-mode-divider" aria-hidden="true">|</span>
            <span className="header-mode-brand">Powered by Bodhi AI</span>
          </div>

          <div className="mode-select-wrapper">
            <select
              className="mode-select"
              value={selectedMode}
              onChange={handleModeChange}
              disabled={loading || modeUpdating}
              aria-label="Switch AI Mode"
              title="Switch AI mode for this conversation"
            >
              {(availableModes.length > 0
                ? availableModes
                : [{ id: "general", name: "General Assistant" }]
              ).map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.name}
                </option>
              ))}
            </select>
            {modeUpdating && (
              <i className="fa-solid fa-spinner fa-spin mode-updating-spinner" aria-label="Saving mode"></i>
            )}
          </div>
        </div>

        <div className="nav-right">
          <div className="userIconDiv" onClick={() => setIsOpen(!isOpen)}>
            <span className="userIcon">
              <i className="fa-solid fa-user"></i>
            </span>
          </div>

          {isOpen && (
            <div className="dropDown">
              {!isMobile && showCard && (
                <ProfileCard 
                  onClose={() => setShowCard(false)}
                  onOpenSettings={(tab) => {
                    setSettingsTab(tab || "appearance");
                    setIsSettingsOpen(true);
                    setIsOpen(false);
                  }}
                />
              )}
              <div className="dropDownItem" onClick={() => setShowCard(!showCard)}>
                <i className="fa-solid fa-circle-user"></i> Profile
              </div>
              <div 
                className="dropDownItem" 
                onClick={() => {
                  setSettingsTab("appearance");
                  setIsSettingsOpen(true);
                  setIsOpen(false);
                }}
              >
                <i className="fa-solid fa-gear"></i> Settings
              </div>
              <div className="dropDownItem logout" onClick={handleLogOut}>
                <i className="fa-solid fa-arrow-right-from-bracket"></i> Log out
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Mobile ProfileCard - Rendered outside dropdown for centering */}
      {showCard && isMobile && (
        <ProfileCard 
          onClose={() => setShowCard(false)} 
          onOpenSettings={(tab) => {
            setSettingsTab(tab || "appearance");
            setIsSettingsOpen(true);
            setShowCard(false);
          }}
        />
      )}

      {/* Global Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal 
          onClose={() => setIsSettingsOpen(false)} 
          initialTab={settingsTab}
        />
      )}

      <main className="chatArea">
        <Chat />
        {loading && (
          <div className="loaderContainer">
            <ScaleLoader color="#4b90ff" height={20} margin={2} />
          </div>
        )}
      </main>

      <footer className="chatInputSection">
        <div className="gemini-input-wrapper">
          <div className={`input-pill ${isRecording ? "recording-pulse" : ""}`}>
            <input
              placeholder={isRecording ? "Listening..." : "Enter a prompt here"}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => (e.key === "Enter" ? getReply() : "")}
            />

            <div className="action-icons">
              <button
                className={`icon-btn mic-btn ${isRecording ? "active" : ""}`}
                onClick={isRecording ? stopRecording : startRecording}
                title="Use microphone"
              >
                <i className={`fa-solid ${isRecording ? "fa-stop" : "fa-microphone"}`}></i>
              </button>

              <button
                className={`icon-btn send-btn ${prompt.trim() ? "visible" : ""}`}
                onClick={getReply}
                disabled={!prompt.trim() || loading}
              >
                <i className="fa-solid fa-paper-plane"></i>
              </button>
            </div>
          </div>
          <p className="disclaimer">Bodhi AI may display inaccurate info, so double-check its responses.</p>
        </div>
      </footer>
    </div>
  );
}
