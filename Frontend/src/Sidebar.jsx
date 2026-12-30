import { useContext, useEffect, useRef, useState } from "react";
import "./Sidebar.css";
import { MyContext } from "./MyContext.jsx";
import { v1 as uuidv1 } from "uuid";
import api from "./services/api";
import { getModeIcon, getModeShortLabel, getModeAccent } from "./modeIcons.js";

export default function Sidebar() {
    const [userPlan, setUserPlan] = useState("free");
    const [loadingThreadId, setLoadingThreadId] = useState(null);
    const latestRequestedThreadRef = useRef(null);

    const {
        allThreads,
        setAllThreads,
        currThreadId,
        setNewChat,
        setPrompt,
        setReply,
        setCurrThreadId,
        setPrevChats,
        setSelectedMode,
        isCollapsed,
        theme,
        toggleTheme,
    } = useContext(MyContext);

    useEffect(() => {
        const fetchUserData = async () => {
            try {
                const { data } = await api.get("/user");
                if (data?.plan) {
                    setUserPlan(data.plan.toLowerCase());
                }
            } catch (err) {
                console.error("Sidebar user fetch error:", err);
            }
        };
        fetchUserData();
    }, []);

    const getAllThreads = async () => {

        try {

            const { data } = await api.get("/api/thread");

            if (Array.isArray(data)) {

                const filteredData = data.map(thread => ({

                    threadId: thread.threadId,

                    title: thread.title,

                    mode: thread.mode || "general"

                }));

                setAllThreads(filteredData);

            }

        }

        catch (err) {

            console.error(err);

        }

    };

    useEffect(() => {

        getAllThreads();

    }, [currThreadId]);
    

    const createNewChat = () => {

        latestRequestedThreadRef.current = null;

        setNewChat(true);

        setPrompt("");

        setReply(null);

        setCurrThreadId(uuidv1());

        setPrevChats([]);

        setSelectedMode("general");

    };

    const changeThread = async (newthreadId) => {

        latestRequestedThreadRef.current = newthreadId;
        setCurrThreadId(newthreadId);
        setLoadingThreadId(newthreadId);

        try {

            const { data } = await api.get(

                `/api/thread/${newthreadId}?includeMeta=true`

            );

            // Ignore stale response if user already switched to another thread
            if (latestRequestedThreadRef.current !== newthreadId) {
                return;
            }

            const messages = Array.isArray(data)
                ? data
                : (Array.isArray(data?.messages) ? data.messages : []);
            const threadMode = (!Array.isArray(data) && data?.mode)
                ? data.mode
                : "general";

            setPrevChats(messages);

            setSelectedMode(threadMode);

            setNewChat(false);

            setReply(null);

        }

        catch (err) {

            console.error(err);

        }

        finally {
            if (latestRequestedThreadRef.current === newthreadId) {
                setLoadingThreadId(null);
            }
        }

    };

    const deleteThread = async (threadId) => {

        try {

            await api.delete(

                `/api/thread/${threadId}`

            );

            setAllThreads(prev =>

                prev.filter(

                    thread =>

                    thread.threadId !== threadId

                )

            );

            if (threadId === currThreadId) {

                createNewChat();

            }

        }

        catch (err) {

            console.error(err);

            alert("Failed to delete thread.");

        }

    };

    return (

        <section className={`sidebar ${isCollapsed ? "collapsed" : ""}`}>

            {!isCollapsed && (

                <div className="sidebar-content">

                    <div className="sidebar-brand">
                        <span className="brand-logo">
                            <i className="fa-solid fa-compass-drafting"></i>
                        </span>
                        <div className="brand-text-wrapper">
                            <span className="brand-name">Bodhi AI</span>
                            <span className={`plan-version-badge plan-badge-${userPlan}`}>
                                {userPlan}
                            </span>
                        </div>
                    </div>

                    <button

                        className="new-chat-btn"

                        onClick={createNewChat}

                    >

                        <div className="btn-left">

                            <span className="btn-text">

                                New Chat

                            </span>

                        </div>

                        <i className="fa-solid fa-pen-to-square"></i>

                    </button>

                    <ul className="history">

                        {

                            allThreads?.map((thread, idx) => (

                                <li

                                    key={idx}

                                    onClick={() =>

                                        changeThread(

                                            thread.threadId

                                        )

                                    }

                                    className={

                                        thread.threadId === currThreadId

                                            ?

                                            "highlighted"

                                            :

                                            ""

                                    }

                                >

                                    <i
                                        className={`fa-solid ${loadingThreadId === thread.threadId ? "fa-spinner fa-spin" : getModeIcon(thread.mode)} thread-mode-icon`}
                                        style={{ color: getModeAccent(thread.mode) }}
                                    ></i>

                                    <div className="thread-meta">
                                        <span className="thread-title">
                                            {thread.title}
                                        </span>
                                        <span className="thread-mode-tag">
                                            {getModeShortLabel(thread.mode)}
                                        </span>
                                    </div>

                                    <i

                                        onClick={(e) => {

                                            e.stopPropagation();

                                            deleteThread(

                                                thread.threadId

                                            );

                                        }}

                                        className="fa-solid fa-trash"

                                    ></i>

                                </li>

                            ))

                        }

                    </ul>

                    <div className="sidebar-footer">
                        <button 
                            className="sidebar-theme-toggle" 
                            onClick={toggleTheme}
                            title={`Switch to ${theme === "dark" ? "Light" : "Dark"} mode`}
                        >
                            <i className={`fa-solid ${theme === "dark" ? "fa-sun" : "fa-moon"}`}></i>
                            <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                        </button>

                        <div className="sign">
                            <p>By Shantanu Sapkal ♥</p>
                        </div>
                    </div>

                </div>

            )}

        </section>

    );

}