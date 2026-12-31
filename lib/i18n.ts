import { computed } from 'vue';
import type { ConfigError, Language } from './config.ts';
import { state } from './store.ts';

const en = {
    generic: 'Chat',
    description: 'Matrix chat next to the map',
    leave: 'Back',
    settings: 'Settings',
    back: 'Back to chat',
    reload: 'Reload chat',
    newTab: 'Open chat in a new tab',
    copy: 'Copy map centre position',
    copied: 'Copied',
    copyFailed: 'Could not copy',
    shown: 'Shown on the map',
    help: 'Help',
    toWindow: 'Move to a window over the map',
    openWindow: 'Chat in a window over the map',
    inWindow: 'The chat is open in a window over the map.',
    closeWindow: 'Close the window and show the chat here',
    loadsFrom: 'Chat loads from',
    helpText: [
        'A sign-in screen: press its button. Sign-in opens in a window of its own and the chat continues here; if the browser blocks that window, allow pop-ups for this page.',
        'An empty chat after pressing sign-in: click "Open chat in a new tab", sign in there, come back and click "Reload chat".',
        'A notice that the chat is open in another window: close that tab and click "Reload chat". The chat runs in one place at a time.',
        'A grey box with nothing in it: the chat server does not allow being shown inside CloudTAK yet. Tell your administrator.'
    ],
    setupTitle: 'Chat is not set up yet',
    setupLocal: 'Fill in the settings here, or upload a configuration file you were given. They are kept in this browser only.',
    setupServer: 'A System Administrator has to set the chat up, here or with a configuration file. It then applies to everyone.',
    current: 'Current configuration',
    none: 'None',
    name: 'Name',
    address: 'Chat address',
    mayUse: 'Chat may use',
    nothing: 'nothing extra',
    keptIn: 'Kept in',
    sourceServer: 'CloudTAK server, for all users. Only System Administrators can change it.',
    sourceLocal: 'This browser only.',
    sourceEmbedded: 'Built into this plugin. It cannot be changed here.',
    setUp: 'Set up here',
    edit: 'Edit settings',
    review: 'Review',
    addressHint: 'Your Element or other Matrix web client, starting with https://',
    options: 'Options',
    option: {
        window: 'Offer the chat in a window over the map',
        copyPosition: 'Offer "copy map centre position"',
        mapLinks: 'Let a grid clicked in the chat centre the map',
        notifications: 'Tell people about new chat messages (each person can switch it off)'
    } as Record<string, string>,
    mapLinksHint: 'Clickable grids and notifications need the map-links module on the chat server.',
    unreadRooms: 'Rooms with new messages',
    notifyTitle: 'Notifications',
    notify: 'Tell me about new chat messages',
    notifyHint: 'The chat then stays loaded while CloudTAK is open. A chat tab open in this browser at the same time will say it is open in another window.',
    notifyBlocked: 'Browser notifications are blocked for this site, so only the number on the chat button shows. Allow them in the browser\'s site settings.',
    notifyUnsupported: 'This browser has no notifications; the number on the chat button still shows.',
    language: 'Language',
    languages: { auto: 'Same as the browser', en: 'English', pl: 'Polski' } as Record<string, string>,
    note: 'Line for the help box, such as who to contact (optional)',
    formErrors: {
        name: 'Give the chat a name of at most 40 characters.',
        url: 'Enter the address of your chat.',
        urlHttps: 'The chat address must start with https://.',
        urlCredentials: 'The chat address must not contain a user name or password.',
        urlFragment: 'The chat address must not contain a # part.',
        note: 'The help line is longer than 300 characters or contains control characters.'
    } as Record<string, string>,
    upload: 'Upload configuration',
    download: 'Download configuration',
    remove: 'Remove configuration',
    confirmTitle: 'Use this configuration?',
    confirmWarn: 'The chat will load from the address below. Continue only if you trust it.',
    apply: 'Use it',
    cancel: 'Cancel',
    saved: 'Configuration saved.',
    removed: 'Configuration removed.',
    refused: 'The server refused the change. Only System Administrators can change the configuration.',
    failed: 'Could not save the configuration.',
    invalid: 'This file cannot be used:',
    features: {
        'microphone': 'microphone',
        'camera': 'camera',
        'clipboard-read': 'read clipboard',
        'clipboard-write': 'write clipboard',
        'fullscreen': 'full screen',
        'display-capture': 'screen sharing'
    } as Record<string, string>,
    errors: {
        tooLarge: 'The file is larger than 16 KB.',
        notJson: 'The file is not valid JSON.',
        notObject: 'The file does not contain a configuration.',
        unknownKey: 'Unknown setting: {field}.',
        schema: 'Unsupported version ("schema" must be 1).',
        name: '"name" is missing, longer than 40 characters or contains control characters.',
        url: '"chatUrl" is missing or is not a valid address.',
        urlHttps: '"chatUrl" must start with https://.',
        urlCredentials: '"chatUrl" must not contain a user name or password.',
        urlFragment: '"chatUrl" must not contain a # part.',
        allow: '"allow" contains a feature that is not supported.',
        type: '"{field}" has the wrong type or value.',
        note: '"note" is longer than 300 characters or contains control characters.'
    } as Record<string, string>
};

const pl: typeof en = {
    generic: 'Czat',
    description: 'Czat Matrix obok mapy',
    leave: 'Wstecz',
    settings: 'Ustawienia',
    back: 'Wróć do czatu',
    reload: 'Odśwież czat',
    newTab: 'Otwórz czat w nowej karcie',
    copy: 'Kopiuj pozycję środka mapy',
    copied: 'Skopiowano',
    copyFailed: 'Nie udało się skopiować',
    shown: 'Pokazano na mapie',
    help: 'Pomoc',
    toWindow: 'Przenieś do okna nad mapą',
    openWindow: 'Czat w oknie nad mapą',
    inWindow: 'Czat jest otwarty w oknie nad mapą.',
    closeWindow: 'Zamknij okno i pokaż czat tutaj',
    loadsFrom: 'Czat ładuje się z',
    helpText: [
        'Ekran logowania: naciśnij jego przycisk. Logowanie otwiera się w osobnym oknie, a czat działa dalej tutaj; jeśli przeglądarka zablokuje to okno, zezwól tej stronie na wyskakujące okna.',
        'Pusty czat po naciśnięciu logowania: kliknij „Otwórz czat w nowej karcie”, zaloguj się tam, wróć tutaj i kliknij „Odśwież czat”.',
        'Komunikat, że czat jest otwarty w innym oknie: zamknij tamtą kartę i kliknij „Odśwież czat”. Czat działa w jednym miejscu naraz.',
        'Szare pole bez treści: serwer czatu nie zezwala jeszcze na wyświetlanie w CloudTAK. Zgłoś administratorowi.'
    ],
    setupTitle: 'Czat nie jest jeszcze skonfigurowany',
    setupLocal: 'Wpisz ustawienia tutaj albo wgraj otrzymany plik konfiguracji. Zostaną zapisane tylko w tej przeglądarce.',
    setupServer: 'Czat musi skonfigurować administrator systemu, tutaj albo plikiem konfiguracji. Ustawienia obowiązują wtedy wszystkich.',
    current: 'Obecna konfiguracja',
    none: 'Brak',
    name: 'Nazwa',
    address: 'Adres czatu',
    mayUse: 'Czat może używać',
    nothing: 'niczego dodatkowego',
    keptIn: 'Zapisana w',
    sourceServer: 'Serwer CloudTAK, dla wszystkich użytkowników. Zmienić ją mogą tylko administratorzy systemu.',
    sourceLocal: 'Tylko ta przeglądarka.',
    sourceEmbedded: 'Wbudowana w tę wtyczkę. Nie można jej tutaj zmienić.',
    setUp: 'Skonfiguruj tutaj',
    edit: 'Zmień ustawienia',
    review: 'Sprawdź',
    addressHint: 'Twój Element albo inny klient Matrix w przeglądarce, zaczyna się od https://',
    options: 'Opcje',
    option: {
        window: 'Czat w oknie nad mapą',
        copyPosition: 'Przycisk „Kopiuj pozycję środka mapy”',
        mapLinks: 'Kliknięcie siatki w czacie centruje mapę',
        notifications: 'Powiadamiaj o nowych wiadomościach na czacie (każdy może to wyłączyć)'
    },
    mapLinksHint: 'Klikalne siatki i powiadomienia wymagają modułu map-links na serwerze czatu.',
    unreadRooms: 'Pokoje z nowymi wiadomościami',
    notifyTitle: 'Powiadomienia',
    notify: 'Powiadamiaj mnie o nowych wiadomościach na czacie',
    notifyHint: 'Czat pozostaje wtedy wczytany, dopóki CloudTAK jest otwarty. Karta czatu otwarta w tej przeglądarce w tym samym czasie pokaże komunikat, że czat jest otwarty w innym oknie.',
    notifyBlocked: 'Powiadomienia przeglądarki są dla tej strony zablokowane, więc widać tylko liczbę na przycisku czatu. Zezwól na nie w ustawieniach strony w przeglądarce.',
    notifyUnsupported: 'Ta przeglądarka nie ma powiadomień; liczba na przycisku czatu nadal się pokazuje.',
    language: 'Język',
    languages: { auto: 'Jak w przeglądarce', en: 'English', pl: 'Polski' },
    note: 'Wiersz do okna pomocy, np. do kogo się zgłosić (opcjonalnie)',
    formErrors: {
        name: 'Podaj nazwę czatu, najwyżej 40 znaków.',
        url: 'Wpisz adres czatu.',
        urlHttps: 'Adres czatu musi zaczynać się od https://.',
        urlCredentials: 'Adres czatu nie może zawierać nazwy użytkownika ani hasła.',
        urlFragment: 'Adres czatu nie może zawierać części po #.',
        note: 'Wiersz pomocy jest dłuższy niż 300 znaków albo zawiera znaki sterujące.'
    },
    upload: 'Wgraj konfigurację',
    download: 'Pobierz konfigurację',
    remove: 'Usuń konfigurację',
    confirmTitle: 'Użyć tej konfiguracji?',
    confirmWarn: 'Czat będzie ładowany z adresu poniżej. Kontynuuj tylko, jeśli mu ufasz.',
    apply: 'Użyj',
    cancel: 'Anuluj',
    saved: 'Konfiguracja zapisana.',
    removed: 'Konfiguracja usunięta.',
    refused: 'Serwer odrzucił zmianę. Konfigurację mogą zmieniać tylko administratorzy systemu.',
    failed: 'Nie udało się zapisać konfiguracji.',
    invalid: 'Tego pliku nie można użyć:',
    features: {
        'microphone': 'mikrofon',
        'camera': 'kamera',
        'clipboard-read': 'odczyt schowka',
        'clipboard-write': 'zapis do schowka',
        'fullscreen': 'pełny ekran',
        'display-capture': 'udostępnianie ekranu'
    },
    errors: {
        tooLarge: 'Plik jest większy niż 16 KB.',
        notJson: 'Plik nie jest poprawnym JSON-em.',
        notObject: 'Plik nie zawiera konfiguracji.',
        unknownKey: 'Nieznane ustawienie: {field}.',
        schema: 'Nieobsługiwana wersja („schema” musi mieć wartość 1).',
        name: 'Brak „name”, jest dłuższe niż 40 znaków albo zawiera znaki sterujące.',
        url: 'Brak „chatUrl” albo nie jest to poprawny adres.',
        urlHttps: '„chatUrl” musi zaczynać się od https://.',
        urlCredentials: '„chatUrl” nie może zawierać nazwy użytkownika ani hasła.',
        urlFragment: '„chatUrl” nie może zawierać części po #.',
        allow: '„allow” zawiera nieobsługiwaną funkcję.',
        type: '„{field}” ma zły typ lub wartość.',
        note: '„note” jest dłuższe niż 300 znaków albo zawiera znaki sterujące.'
    }
};

export type Strings = typeof en;

export function strings(language: Language | undefined, browser: string | undefined): Strings {
    const chosen = !language || language === 'auto' ? (browser ?? '').toLowerCase().slice(0, 2) : language;
    return chosen === 'pl' ? pl : en;
}

export function describeError(s: Strings, error: ConfigError): string {
    return (s.errors[error.code] ?? error.code).replace('{field}', error.field ?? '');
}

/** Texts in the language the configuration asks for, or the browser's */
export function useT() {
    return computed(() => strings(state.config?.language, typeof navigator === 'undefined' ? undefined : navigator.language));
}

export function currentT(): Strings {
    return strings(state.config?.language, typeof navigator === 'undefined' ? undefined : navigator.language);
}
