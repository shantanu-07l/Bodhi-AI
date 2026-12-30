import { useContext, useEffect, useState } from "react";
import "./Chat.css";
import { MyContext } from "./MyContext";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import { getModeIcon, getModeAccent } from "./modeIcons.js";

export default function Chat() {
  const {
    newChat,
    prevChats,
    reply,
    setPrompt,
    selectedMode,
    setSelectedMode,
    availableModes,
    modesLoading,
  } = useContext(MyContext);
  const [latestReply, setLatestReply] = useState(null);

  const activeMode =
    availableModes.find((m) => m.id === selectedMode) ||
    availableModes[0] || {
      id: "general",
      name: "General Assistant",
      description: "Clear, accurate answers for everyday questions and explanations.",
      welcomeMessage:
        "Hi! I'm Bodhi AI. Ask me anything—concepts, planning, everyday questions, or quick explanations.",
      suggestedPrompts: [
        "Explain how DNS works in simple terms.",
        "Give me a 30-minute daily routine to stay productive.",
        "What are the pros and cons of remote work?",
        "Help me plan a weekend trip on a moderate budget.",
      ],
    };

  const activeModeIcon = getModeIcon(activeMode.id);
  const activeModeAccent = getModeAccent(activeMode.id);

  const handleSelectMode = (modeId) => {
    if (modeId && modeId !== selectedMode) {
      setSelectedMode(modeId);
    }
  };

  useEffect(() => {
    if (reply === null) {
      setLatestReply(null);
      return;
    }

    if (!prevChats?.length) return;

    const content = reply.split(" "); //individual words

    let idx = 0;
    const interval = setInterval(() => {
      setLatestReply(content.slice(0, idx + 1).join(" "));

      idx++;
      if (idx >= content.length) clearInterval(interval);
    }, 40);

    return () => clearInterval(interval);
  }, [prevChats, reply]);

  return (
    <div className="chats">
      {newChat ? (
        <div className="welcome-container">
          <h1 className="welcome-title">Bodhi AI</h1>
          <p className="welcome-subtitle">{activeMode.welcomeMessage}</p>

          {/* Assistant Mode Selection Cards */}
          <div className="mode-section">
            <div className="mode-section-label">Choose an AI Mode</div>
            {modesLoading && availableModes.length === 0 ? (
              <div className="modes-loading">Loading AI assistants...</div>
            ) : (
              <div className="mode-cards-grid" role="group" aria-label="AI Modes">
                {availableModes.map((mode) => {
                  const isSelected = mode.id === activeMode.id;
                  const iconClass = getModeIcon(mode.id);
                  const accent = getModeAccent(mode.id);
                  return (
                    <button
                      type="button"
                      key={mode.id}
                      className={`mode-card ${isSelected ? "selected" : ""}`}
                      style={{ "--mode-accent": accent }}
                      onClick={() => handleSelectMode(mode.id)}
                      aria-pressed={isSelected}
                    >
                      <div className="mode-card-top">
                        <span className="mode-card-icon">
                          <i className={`fa-solid ${iconClass}`}></i>
                        </span>
                        {isSelected && (
                          <span className="mode-card-check" aria-hidden="true">
                            <i className="fa-solid fa-check"></i>
                          </span>
                        )}
                      </div>
                      <div className="mode-card-name">{mode.name}</div>
                      <div className="mode-card-desc">{mode.description}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mode-Specific Suggested Prompts */}
          {activeMode.suggestedPrompts?.length > 0 && (
            <div className="suggestions-section">
              <div className="mode-section-label">
                Suggested prompts for {activeMode.name}
              </div>
              <div className="suggestions-grid">
                {activeMode.suggestedPrompts.map((promptText, idx) => (
                  <button
                    type="button"
                    className="suggestion-card"
                    style={{ "--mode-accent": activeModeAccent }}
                    key={`${activeMode.id}-${idx}`}
                    onClick={() => setPrompt(promptText)}
                  >
                    <div className="suggestion-icon">
                      <i className={`fa-solid ${activeModeIcon}`}></i>
                    </div>
                    <div className="suggestion-title">{promptText}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {prevChats?.slice(0, -1).map((chat, idx) => (
            chat.role === "user" ? (
              <div className="userDiv" key={idx}>
                <p className="userMessage">{chat.content}</p>
              </div>
            ) : (
              <div className="gptDiv" key={idx}>
                <div
                  className="ai-avatar"
                  style={{ background: activeModeAccent }}
                  title={activeMode.name}
                >
                  <i className={`fa-solid ${getModeIcon(chat.mode || activeMode.id)}`}></i>
                </div>
                <div className="ai-content">
                  <ReactMarkdown rehypePlugins={[rehypeHighlight]}>
                    {chat.content}
                  </ReactMarkdown>
                </div>
              </div>
            )
          ))}

          {prevChats.length > 0 && (() => {
            const lastMsg = prevChats[prevChats.length - 1];
            if (lastMsg.role === "user") {
              return (
                <div className="userDiv" key="last-msg">
                  <p className="userMessage">{lastMsg.content}</p>
                </div>
              );
            }
            return (
              <div className="gptDiv" key="last-msg">
                <div
                  className="ai-avatar"
                  style={{ background: activeModeAccent }}
                  title={activeMode.name}
                >
                  <i className={`fa-solid ${getModeIcon(lastMsg.mode || activeMode.id)}`}></i>
                </div>
                <div className="ai-content">
                  <ReactMarkdown rehypePlugins={[rehypeHighlight]}>
                    {latestReply == null ? lastMsg.content : latestReply}
                  </ReactMarkdown>
                </div>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}

