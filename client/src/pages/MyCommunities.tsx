import useCommunityList from "../hooks/useCommunityList.ts";
import MyCommunityView from "../components/MyCommunityView.tsx";
import useAuth from "../hooks/useAuth.ts";
import LoadingSpinner from "../components/LoadingSpinner.tsx";

/**
 * Shows communities the logged-in user has joined or owns, with a leave
 * option for each one they're a member of
 */
export default function MyCommunities() {
  const allCommunities = useCommunityList();
  const { username } = useAuth();

  if (!allCommunities) return <LoadingSpinner />;

  // loading or error comes straight from the hook
  if ("message" in allCommunities) {
    return <div className="content">{allCommunities.message}</div>;
  }

  // filter down to communities the user's part of
  const mine = allCommunities.filter(
    (c) => c.owner.username === username || c.members.some((m) => m.username === username),
  );

  return (
    <div className="content">
      <div className="spacedSection">
        <h2>My communities</h2>
        {mine.length === 0 ? (
          <div>you haven&apos;t joined any communities yet</div>
        ) : (
          <div className="dottedList" role="list">
            {mine.map((community) => (
              <MyCommunityView {...community} key={community.communityId} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
