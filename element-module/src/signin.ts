/**
 * Signing in while the chat is framed.
 *
 * Two things stand in the way. Sign-in pages refuse to be shown inside a frame, so a
 * framed chat that leaves for one ends as a blank page. And some browsers (Safari) keep
 * a framed chat's storage apart from the same chat in a tab, so signing in "in another
 * tab" never reaches the frame.
 *
 * So the framed chat sends the sign-in to a window of its own and finishes it itself:
 *
 *   frame    the person presses the chat's sign-in button; a window is opened at once,
 *            because a browser only allows that during the click
 *   frame    the chat stores its half of the handshake here and sets off for the sign-in
 *            address; that step is stopped and the window is sent there instead
 *   window   the sign-in pages, at top level, address bar in view
 *   window   back at the chat's address with a one-time code: it gives that address to
 *            the frame that opened it, and closes
 *   frame    loads that address; the chat completes the sign-in with what it stored
 *
 * The one-time code is useless without the half kept in the frame, and it is passed
 * between two windows of the chat's own address only. Whether the answer belongs to the
 * sign-in that was started is checked by the chat itself, as in any sign-in.
 *
 * Stopping the frame from leaving needs the browser's Navigation API. Without it, or
 * when the browser blocks the window, the frame stays as it is and says where the chat
 * can be opened instead.
 *
 * Tied to Element Web in one place: SIGN_IN_BUTTON.
 */

/** Element Web's "Continue" on its sign-in page (components/structures/auth/Login.tsx) */
const SIGN_IN_BUTTON = '.mx_Login_fullWidthButton';
/** A window opened for a sign-in that then never set off is closed again */
const WINDOW_WAIT_MS = 15000;
/** Where the frame keeps the function its sign-in window calls */
const RECEIVER = Symbol.for('cloudtak-matrix-chat/signin');
const NOTICE = 'cloudtak-signin-notice';

export interface SignInTexts {
    /** In the window, until the sign-in address is known */
    opening: string;
    /** In the window, when it has done its part and cannot close itself */
    done: string;
    /** In the frame: the browser did not allow the window */
    blocked: string;
    /** In the frame: this browser cannot keep the frame from leaving */
    elsewhere: string;
    /** The link that opens the chat in a tab of its own */
    open: string;
}

const TEXTS: Record<string, SignInTexts> = {
    en: {
        opening: 'Opening sign-in…',
        done: 'Signed in. You can close this window.',
        blocked: 'The browser blocked the sign-in window. Allow pop-ups for this page and press the button again.',
        elsewhere: 'In this browser, sign-in cannot be shown inside the map.',
        open: 'Open the chat in its own tab'
    },
    pl: {
        opening: 'Otwieranie logowania…',
        done: 'Zalogowano. Możesz zamknąć to okno.',
        blocked: 'Przeglądarka zablokowała okno logowania. Zezwól tej stronie na wyskakujące okna i naciśnij przycisk ponownie.',
        elsewhere: 'W tej przeglądarce logowania nie da się pokazać wewnątrz mapy.',
        open: 'Otwórz czat w osobnej karcie'
    }
};

export function signInTexts(language: string): SignInTexts {
    return TEXTS[language.slice(0, 2)] ?? TEXTS.en;
}

/** The one-time code and state in a callback address's fragment, read the way Element Web reads it */
export function callbackOf(hash: string): { code: string; state: string } | null {
    const main = hash.replace(/^#/, '').split('?', 2)[0];
    if (!main.includes('=')) return null;

    const params = new URLSearchParams(main);
    const code = params.get('code');
    const state = params.get('state');
    return code && state ? { code, state } : null;
}

type Receiver = (from: unknown, url: unknown) => boolean;

/**
 * In a window at top level: if a framed chat opened it for its sign-in and the sign-in
 * has come back, give the callback address to that frame. True when the frame took it;
 * the chat must then not start in this window.
 */
export function handBack(page: Window, texts: SignInTexts): boolean {
    if (!callbackOf(page.location.hash)) return false;

    let receive: unknown;
    try {
        receive = (page.opener as Record<symbol, unknown> | null)?.[RECEIVER];
    } catch {
        return false;       // opened from another address: not ours to read
    }
    if (typeof receive !== 'function') return false;
    if (!(receive as Receiver)(page, page.location.pathname + page.location.search + page.location.hash)) return false;

    page.document.title = texts.done;
    page.document.body.textContent = texts.done;
    page.close();
    return true;
}

/** Say something in the frame, above the chat, with the way out next to it */
function notice(page: Window, text: string, linkText: string): void {
    const doc = page.document;
    let box = doc.querySelector<HTMLElement>(`[data-role="${NOTICE}"]`);
    if (!box) {
        box = doc.createElement('div');
        box.setAttribute('data-role', NOTICE);
        box.setAttribute('role', 'status');
        box.style.cssText = 'position: fixed; z-index: 10000; top: 0; left: 0; right: 0; padding: 10px 14px; font: 14px/1.4 sans-serif; '
            + 'background: var(--cpd-color-bg-subtle-secondary, #f4f6fa); color: var(--cpd-color-text-primary, #1b1d22); '
            + 'border-bottom: 1px solid var(--cpd-color-border-interactive-secondary, #8d97a5)';
        doc.body.append(box);
    }

    const link = doc.createElement('a');
    link.href = page.location.origin + page.location.pathname;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = linkText;
    link.style.cssText = 'color: inherit; text-decoration: underline';
    box.replaceChildren(`${text} `, link);
}

/** In the frame: send the chat's sign-in to a window of its own, and take its answer back */
export function signInByWindow(page: Window, texts: SignInTexts): void {
    const navigation = (page as { navigation?: Navigation }).navigation;
    let opened: Window | null = null;
    let unused: ReturnType<typeof setTimeout> | undefined;

    const open = (): Window | null => {
        opened = page.open('', '_blank');
        if (opened) {
            try {
                opened.document.title = texts.opening;
                opened.document.body.textContent = texts.opening;
            } catch {
                // a window that cannot be written to is still a window
            }
        }
        return opened;
    };
    const drop = (): void => {
        clearTimeout(unused);
        if (opened && !opened.closed) opened.close();
        opened = null;
    };

    // The click: have the window ready before the chat needs it
    page.document.addEventListener('click', (event) => {
        const target = event.target as { closest?: (selector: string) => unknown } | null;
        if (!target?.closest?.(SIGN_IN_BUTTON)) return;

        drop();
        if (navigation && open()) {
            unused = setTimeout(drop, WINDOW_WAIT_MS);
            return;
        }
        // No window, or no way to keep the frame here: the chat is not told about the
        // click, since starting a sign-in now would only blank the frame
        event.stopPropagation();
        event.preventDefault();
        notice(page, navigation ? texts.blocked : texts.elsewhere, texts.open);
    }, true);

    // The chat sets off for another address: the window goes there, the frame stays
    navigation?.addEventListener('navigate', (event) => {
        if (!event.cancelable || event.hashChange || event.downloadRequest !== null) return;
        const to = new URL(event.destination.url);
        if (to.origin === page.location.origin || !/^https?:$/.test(to.protocol)) return;

        event.preventDefault();
        clearTimeout(unused);
        if (opened?.closed !== false) open();
        if (opened) opened.location.replace(to.href);
        else notice(page, texts.blocked, texts.open);
    });

    // The window is back with the answer: load its address here, where the other half is
    const receive: Receiver = (from, url) => {
        if (opened === null || from !== opened || typeof url !== 'string') return false;

        const back = new URL(url, page.location.origin);
        if (back.origin !== page.location.origin || !callbackOf(back.hash)) return false;

        clearTimeout(unused);
        opened = null;
        page.history.replaceState(null, '', back.pathname + back.search + back.hash);
        page.setTimeout(() => page.location.reload(), 0);       // once the window has had its answer
        return true;
    };
    (page as unknown as Record<symbol, unknown>)[RECEIVER] = receive;
}
