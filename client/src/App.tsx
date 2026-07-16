/* eslint no-console: "off" */

import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import Login from "./pages/Login.tsx";
import { loginUser } from "./services/userService.ts";
import type { AuthContext } from "./contexts/LoginContext.ts";
import Layout from "./components/Layout.tsx";
import Home from "./pages/Home.tsx";
import ThreadList from "./pages/ThreadList.tsx";
import Profile from "./pages/Profile.tsx";
import { io } from "socket.io-client";
import type { GameSocket } from "./util/types.ts";
import LoggedInRoute from "./components/LoggedInRoute.tsx";
import NewGame from "./pages/NewGame.tsx";
import Game from "./pages/Game.tsx";
import GameList from "./pages/GameList.tsx";
import ThreadPage from "./pages/ThreadPage.tsx";
import { ErrorBoundary } from "react-error-boundary";
import fallback from "./fallback.tsx";
import NewThread from "./pages/NewThread.tsx";
import TimeContextKeeper from "./components/UpdatingTimeContext.tsx";
import Communities from "./pages/Communities.tsx";
import NewCommunity from "./pages/NewCommunity.tsx";
import CommunityPage from "./pages/CommunityPage.tsx";
import FindMatch from "./pages/FindMatch.tsx";
import Leaderboard from "./pages/Leaderboard.tsx";
/** If `true`, all incoming socket messages will be logged */
const DEBUG_SOCKETS = false;

/**
 * Websocket connection for the app. It would be natural to define this in a
 * useEffect hook, but the React docts advise against this.
 * https://react.dev/learn/you-might-not-need-an-effect#initializing-the-application
 * */
let socket: GameSocket | null = null;
if (typeof window !== "undefined") {
  socket = io();
  if (DEBUG_SOCKETS) {
    socket.onAny((tag, payload) => {
      console.log(`from socket got ${tag}(${JSON.stringify(payload)})`);
    });
  }
}

function NoSuchRoute() {
  const { pathname } = useLocation();
  return `No page found for route '${pathname}'`;
}

const STORAGE_KEY = "shufflr_auth";

export default function App() {
  const [auth, setAuthState] = useState<AuthContext | null>(null);
  // true once we've checked localStorage — prevents flashing to /login on reload
  const [restored, setRestored] = useState(false);

  // saves creds to localStorage so we can restore on reload
  const setAuth = (a: AuthContext | null) => {
    if (a) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ username: a.user.username, password: a.pass }),
      );
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    setAuthState(a);
  };

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    // always resolve via a promise so setState never fires synchronously in the effect body
    let restorePromise: Promise<void>;
    if (saved) {
      const { username, password } = JSON.parse(saved) as { username: string; password: string };
      // re-validate the saved creds against the server in case password changed
      restorePromise = loginUser({ username, password }).then((user) => {
        if (!("error" in user)) {
          setAuthState({
            user,
            pass: password,
            reset: () => {
              localStorage.removeItem(STORAGE_KEY);
              setAuthState(null);
            },
          });
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      });
    } else {
      restorePromise = Promise.resolve();
    }
    restorePromise.then(() => setRestored(true));
  }, []); // only run on mount

  if (!restored) return null;

  return (
    socket && (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login setAuth={setAuth} />} />
          <Route
            element={
              <LoggedInRoute auth={auth} socket={socket}>
                <TimeContextKeeper updateFrequency={20 * 1000}>
                  <ErrorBoundary fallbackRender={fallback}>
                    <Layout />
                  </ErrorBoundary>
                </TimeContextKeeper>
              </LoggedInRoute>
            }
          >
            <Route path="/" element={<Home />} />
            <Route path="/forum" element={<ThreadList />} />
            <Route path="/forum/post/new" element={<NewThread />} />
            <Route path="/forum/post/:threadId" element={<ThreadPage />} />
            <Route path="/games" element={<GameList />} />
            <Route path="/game/new" element={<NewGame />} />
            <Route path="/matchmaking" element={<FindMatch />} />
            <Route path="/game/:gameId" element={<Game />} />
            <Route path="/profile/:username" element={<Profile />} />
            <Route path="/community" element={<Communities />} />
            <Route path="/community/new" element={<NewCommunity />} />
            <Route path="/community/:id" element={<CommunityPage />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/*" element={<NoSuchRoute />} />
          </Route>
        </Routes>
      </BrowserRouter>
    )
  );
}
