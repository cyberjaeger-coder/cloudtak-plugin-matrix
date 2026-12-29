/**
 * How many rooms have unread notifications, read from the page title.
 *
 * Element Web writes its title as "<brand> <status> | <room name>", where the
 * status ends in "[3]" when three rooms have unread notifications ("*" means
 * activity without notifications, "[Offline] " comes first when disconnected).
 * The module API has no unread count, and the title is the one place Element
 * publishes it for the browser tab.
 *
 * Only the part before the room name is read: a room called "Team [7]" counts
 * for nothing.
 */
export function unreadRooms(title: string): number {
    const status = title.split(' | ')[0];
    const count = /\[(\d{1,6})\]\s*$/.exec(status);
    return count ? Number(count[1]) : 0;
}
