import { ShareButton } from "../components/ShareButton";

/** What an invite shares, with its link: never a result, so a result shared in public never carries a code. */
const INVITE_MESSAGE = "Follow me on Dailies and compare puzzle results.";

/** The link that follows you, for a code: a path on the site, resolved against the page when shared. */
export function inviteLinkPath(friendCode: string): string {
  return `/friends/add/${friendCode}`;
}

/**
 * "Invite a friend": shares your invite link, with the Web Share API where there is one, or copies it; outlined when
 * `quiet`, where it isn't the main action.
 */
export function InviteAFriend({ friendCode, quiet = false }: { friendCode: string; quiet?: boolean }) {
  return (
    <ShareButton
      text={INVITE_MESSAGE}
      url={inviteLinkPath(friendCode)}
      label="Invite a friend"
      whenCopyFails="Couldn't copy your invite link"
      align="start"
      quiet={quiet}
    />
  );
}
