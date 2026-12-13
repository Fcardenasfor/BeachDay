# iOS Home Screen web apps: Web Push, badging, manifest id

Source: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ (WebKit blog, iOS/iPadOS 16.4, retrieved 2026-12-13).

- "with iOS and iPadOS 16.4, we are adding support for Web Push to **Home Screen web apps**". Push only works after the user adds the app to the Home Screen; it doesn't work in a Safari tab on iOS.
- A web app "can request permission to receive push notifications as long as that request is in response to direct user interaction — such as tapping on a 'subscribe' button".
- Notifications use APNs. "You do not need to be a member of the Apple Developer Program". Allow `*.push.apple.com` if you control the push endpoints.
- Badging API (`setAppBadge`, `clearAppBadge`) is supported once notifications are allowed.
- **Manifest `id`:** "iOS and iPadOS use the Manifest ID for the purpose of syncing Focus" settings. The user-edited name plus the `id` identify each install.
- Any site whose manifest sets `display` to `standalone` or `fullscreen` "will open as a web app when a user taps its icon. This is true no matter which browser added the website to the Home Screen."
- If no icon is provided, iOS 16.4 "will create and display a monogram icon". Provide manifest `icons` (supported since iOS 15.4) or `apple-touch-icon`.

## Consequences for Beach Day
- v1 has no push notifications. If a "storm alert" feature is ever proposed, it needs a server push endpoint. That conflicts with D1 (no other servers) unless done in Netlify Functions, so raise it with the lead.
- Ship `id: "/"`, so installs are stable across `start_url` changes.
