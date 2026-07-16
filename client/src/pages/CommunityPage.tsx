import "./CommunityPage.css";
import { useParams, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CommunityInfo,
  EuchreOptions,
  GameKey,
  LobbyInfo,
  PresidentOptions,
} from "@shufflr/shared";
import { euchreDefaultOptions, presidentDefaultOptions } from "@shufflr/shared";
import {
  getCommunityById,
  acceptMember,
  rejectMember,
  removeMember,
  getOnlineMembers,
} from "../services/communityService.ts";
import { createLobby, lobbyList } from "../services/lobbyService.ts";
import useAuth from "../hooks/useAuth.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import useLeaderboard from "../hooks/useLeaderboard.ts";
import ChatPanel from "../components/ChatPanel.tsx";
import LobbyCard from "../components/LobbyCard.tsx";
import LeaderboardView from "../components/LeaderboardView.tsx";
import { gameNames } from "../util/consts.ts";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import { Plus, X } from "lucide-react";

/**
 * Shows a community page with tabbed sections for member management, lobbies,
 * and leaderboard, with chat pinned on the right.
 */
export default function CommunityPage() {
  const { id } = useParams();
  const auth = useAuth();
  const { socket } = useLoginContext();
  const navigate = useNavigate();

  const [community, setCommunity] = useState<CommunityInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [onlineMembers, setOnlineMembers] = useState<string[]>([]);

  const [activeTab, setActiveTab] = useState<"pending" | "members" | "lobbies" | "leaderboard">(
    "lobbies",
  );

  const [lobbies, setLobbies] = useState<LobbyInfo[] | null>(null);
  const [lobbyErr, setLobbyErr] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const prevLobbiesRef = useRef<LobbyInfo[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [gameType, setGameType] = useState<GameKey | "">("");
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [presidentOptions, setPresidentOptions] =
    useState<PresidentOptions>(presidentDefaultOptions);
  const [euchreOptions, setEuchreOptions] = useState<EuchreOptions>(euchreDefaultOptions);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [membershipErr, setMembershipErr] = useState<string | null>(null);

  const [leftPct, setLeftPct] = useState(55);
  const dragging = useRef(false);
  const layoutRef = useRef<HTMLDivElement>(null);

  const { leaderboardSnapshot, fetchCommunityLeaderboard } = useLeaderboard();
  const [leaderboardPage, setLeaderboardPage] = useState(1);

  const handleDividerMouseDown = () => {
    dragging.current = true;
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging.current || !layoutRef.current) return;
    const rect = layoutRef.current.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setLeftPct(Math.max(25, Math.min(75, pct)));
  }, []);

  const handleMouseUp = () => {
    dragging.current = false;
  };

  useEffect(() => {
    let ignore = false;
    const fetchCommunity = async () => {
      const result = await getCommunityById(id!);
      if (ignore) return;
      if ("error" in result) {
        setErr(result.error);
      } else {
        setCommunity(result);
      }
    };

    const fetchOnline = async () => {
      const result = await getOnlineMembers(id!);
      if (ignore) return;
      if (!("error" in result)) setOnlineMembers(result);
    };

    fetchCommunity();
    fetchOnline();
    socket.on("communityUpdated", fetchCommunity);
    socket.on("communityUpdated", fetchOnline);
    return () => {
      ignore = true;
      socket.off("communityUpdated", fetchCommunity);
      socket.off("communityUpdated", fetchOnline);
    };
  }, [id, socket]);

  useEffect(() => {
    let ignore = false;
    const fetchLobbies = async () => {
      const result = await lobbyList();
      if (ignore) return;
      if ("error" in result) {
        setLobbyErr(result.error);
        return;
      }
      const fresh = result.filter((l) => l.communityId === id);

      for (const prev of prevLobbiesRef.current) {
        if (prev.status !== "waiting") continue;
        if (!prev.players.some((p) => p.username === auth.username)) continue;
        const updated = fresh.find((l) => l.lobbyId === prev.lobbyId);
        if (updated && updated.status === "in_progress" && updated.gameId) {
          navigate(`/game/${updated.gameId}`);
          return;
        }
      }

      prevLobbiesRef.current = fresh;
      setLobbies(fresh);
    };

    fetchLobbies();
    socket.emit("communityWatch", { auth, payload: id! });
    socket.on("lobbyUpdated", fetchLobbies);

    return () => {
      ignore = true;
      socket.off("lobbyUpdated", fetchLobbies);
      socket.emit("communityLeave", { auth, payload: id! });
    };
  }, [id, refreshTick, auth, socket, navigate]);

  useEffect(() => {
    if (activeTab !== "leaderboard") return;
    void fetchCommunityLeaderboard(leaderboardPage, id!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, leaderboardPage, id]);

  const onRefresh = () => setRefreshTick((t) => t + 1);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!gameType) {
      setFormErr("select a game type");
      return;
    }
    const options =
      gameType === "president"
        ? presidentOptions
        : gameType === "euchre"
          ? euchreOptions
          : undefined;
    const result = await createLobby(auth, { communityId: id!, gameType, maxPlayers, options });
    if ("error" in result) {
      setFormErr(result.error);
      return;
    }
    setShowForm(false);
    setGameType("");
    setMaxPlayers(2);
    setPresidentOptions(presidentDefaultOptions);
    setEuchreOptions(euchreDefaultOptions);
    setFormErr(null);
    onRefresh();
  };

  const handleAccept = async (username: string) => {
    const result = await acceptMember(auth, id!, username);
    if ("error" in result) {
      setMembershipErr(result.error);
      return;
    }
    setCommunity(result);
    setMembershipErr(null);
  };

  const handleReject = async (username: string) => {
    const result = await rejectMember(auth, id!, username);
    if ("error" in result) {
      setMembershipErr(result.error);
      return;
    }
    setCommunity(result);
    setMembershipErr(null);
  };

  const handleRemove = async (username: string) => {
    const result = await removeMember(auth, id!, username);
    if ("error" in result) {
      setMembershipErr(result.error);
      return;
    }
    setCommunity(result);
    setMembershipErr(null);
  };

  if (err) return <div className="content">{err}</div>;
  if (!community) return <LoadingSpinner center />;

  const isOwner = community.owner.username === auth.username;
  const isMember = community.members.some((m) => m.username === auth.username);
  const availableTabs = [
    ...(isOwner
      ? [
          { key: "pending" as const, label: `Pending (${community.pending.length})` },
          { key: "members" as const, label: "Members" },
        ]
      : []),
    { key: "lobbies" as const, label: "Lobbies" },
    { key: "leaderboard" as const, label: "Leaderboard" },
  ];

  if (!isOwner && !isMember) {
    return (
      <div className="content">You need to be accepted as a member to view this community.</div>
    );
  }

  return (
    <div
      className="communityLayout"
      ref={layoutRef}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className="communityPanel" style={{ width: `${leftPct}%` }}>
        <div className="communityPanel-header">
          <h2 className="communityPanel-title">{community.name}</h2>
        </div>

        <div className="communityTabs" role="tablist" aria-label="Community sections">
          {availableTabs.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`communityTab${activeTab === tab.key ? " active" : ""}`}
              onClick={() => {
                setActiveTab(tab.key);
                if (tab.key === "leaderboard") setLeaderboardPage(1);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="communityTabPanel" role="tabpanel">
          {activeTab === "pending" && isOwner && (
            <>
              {membershipErr && <p className="error-message">{membershipErr}</p>}
              {community.pending.length === 0 ? (
                <div className="communityLobbies-empty">No pending requests.</div>
              ) : (
                <div>
                  {community.pending.map((u) => (
                    <div key={u.username} className="memberRow">
                      <span className="name">{u.username}</span>
                      <button className="primary narrow" onClick={() => handleAccept(u.username)}>
                        Accept
                      </button>
                      <button className="secondary narrow" onClick={() => handleReject(u.username)}>
                        Reject
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "members" && isOwner && (
            <>
              {membershipErr && <p className="error-message">{membershipErr}</p>}
              <div>
                {community.members.map((u) => (
                  <div key={u.username} className="memberRow">
                    <span className="name">{u.display || u.username}</span>
                    <span className="communitySection-label">{u.username}</span>
                    {onlineMembers.includes(u.username) && (
                      <span style={{ color: "green", fontSize: "0.75rem" }}>● online</span>
                    )}
                    {u.username !== auth.username && (
                      <button className="secondary narrow" onClick={() => handleRemove(u.username)}>
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === "lobbies" && (
            <>
              <div className="communityTabActions">
                <span className="communitySection-label">
                  {lobbies ? `${lobbies.length} lobbies` : ""}
                </span>
                <button
                  className={showForm ? "secondary narrow" : "primary narrow"}
                  onClick={() => {
                    setShowForm((s) => !s);
                    setFormErr(null);
                  }}
                >
                  {showForm ? (
                    <>
                      <X size={14} /> Cancel
                    </>
                  ) : (
                    <>
                      <Plus size={14} /> Create Lobby
                    </>
                  )}
                </button>
              </div>

              {showForm && (
                <form className="communityLobbyForm" onSubmit={handleCreate}>
                  <label>
                    Game type
                    <select
                      value={gameType}
                      aria-label="game type"
                      onChange={(e) => setGameType(e.target.value as GameKey | "")}
                    >
                      <option value="">— select a game —</option>
                      {Object.entries(gameNames).map(([key, name]) => (
                        <option key={key} value={key}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Max players
                    <select
                      value={maxPlayers}
                      aria-label="max players"
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    >
                      <option value={2}>2</option>
                      <option value={3}>3</option>
                      <option value={4}>4</option>
                    </select>
                  </label>

                  {gameType === "president" && (
                    <fieldset className="lobbyOptionsFieldset">
                      <legend>Rule Options</legend>
                      <label className="lobbyOptionCheckbox">
                        <input
                          type="checkbox"
                          checked={presidentOptions.twoAsLastCardIsToilet}
                          onChange={(e) =>
                            setPresidentOptions((o) => ({
                              ...o,
                              twoAsLastCardIsToilet: e.target.checked,
                            }))
                          }
                        />
                        Playing a 2 as your last card makes you Toilet
                      </label>
                      <label className="lobbyOptionCheckbox">
                        <input
                          type="checkbox"
                          checked={presidentOptions.doubleTrade}
                          onChange={(e) =>
                            setPresidentOptions((o) => ({ ...o, doubleTrade: e.target.checked }))
                          }
                        />
                        President &amp; Toilet get 2 trades instead of 1
                      </label>
                    </fieldset>
                  )}

                  {gameType === "euchre" && (
                    <fieldset className="lobbyOptionsFieldset">
                      <legend>Rule Options</legend>
                      <label className="lobbyOptionCheckbox">
                        <input
                          type="checkbox"
                          checked={euchreOptions.noStickTheDealer}
                          onChange={(e) =>
                            setEuchreOptions((o) => ({
                              ...o,
                              noStickTheDealer: e.target.checked,
                            }))
                          }
                        />
                        Re-deal if everyone passes in round 2 (no stick the dealer)
                      </label>
                    </fieldset>
                  )}

                  {formErr && <p className="error-message">{formErr}</p>}
                  <div>
                    <button className="primary narrow">Create</button>
                  </div>
                </form>
              )}

              {lobbyErr && <p className="error-message">{lobbyErr}</p>}
              {!lobbies ? (
                <LoadingSpinner center />
              ) : lobbies.length === 0 ? (
                <div className="communityLobbies-empty">
                  No lobbies yet. Create one to get started.
                </div>
              ) : (
                <div role="list">
                  {lobbies.map((lobby) => (
                    <LobbyCard
                      key={lobby.lobbyId}
                      lobby={lobby}
                      currentUsername={auth.username}
                      onRefresh={onRefresh}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "leaderboard" && (
            <LeaderboardView
              leaderboardSnapshot={leaderboardSnapshot}
              currentUser={auth.username}
              page={leaderboardPage}
              setPage={setLeaderboardPage}
            />
          )}
        </div>
      </div>

      <div className="resizeDivider" onMouseDown={handleDividerMouseDown} />

      <div className="communityChat">
        <div className="communityChat-header">Chat</div>
        <ChatPanel chatId={community.chatId} />
      </div>
    </div>
  );
}
