import { ShareButton } from "../components/ShareButton";

/** What an invite shares, with its link: never a result, so a result shared in public never carries a code. */
const INVITE_MESSAGE = "Follow me on Dailies and compare puzzle results.";

/** The link that follows you, for a code. */
export function inviteLinkPath(friendCode: string): string {
  return `/friends/add/${friendCode}`;
}

/** "Invite a friend": shares your invite link, with the Web Share API where there is one, or copies it. */
export function InviteAFriend({ inviteUrl }: { inviteUrl: string }) {
  return <ShareButton result={INVITE_MESSAGE} url={inviteUrl} label="Invite a friend" sharing="your invite link" />;
}
