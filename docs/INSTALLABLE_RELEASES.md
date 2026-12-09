# Installable releases

## Build outputs

| Target | Output | Build route |
| --- | --- | --- |
| Windows | NSIS `.exe` | Cross-platform artifacts workflow on Windows |
| macOS | `.dmg` | Cross-platform artifacts workflow on macOS |
| Linux | `.AppImage`, `.deb` | Cross-platform artifacts workflow or local desktop packaging |
| Android testing | `.apk` | Mobile installable builds workflow, preview profile |
| Android Play Store | `.aab` | Mobile installable builds workflow, production profile |
| iOS testing | Provisioned `.ipa` | Mobile installable builds workflow, preview profile |
| iOS App Store/TestFlight | Signed production build | Mobile installable builds workflow, production profile |

JavaScript bundle artifacts are separate from installable binaries. Installer builds remain separate from store submission. Publishing a stable GitHub release triggers an EAS Update for compatible native builds. iOS preview builds require registered device provisioning; an IPA cannot be installed arbitrarily on any iPhone.

## Configure mobile builds

On an authenticated developer workstation, initialize/link the Expo project from `apps/mobile` using EAS CLI 18. Configure Android and iOS signing credentials interactively with `eas credentials` before running the non-interactive workflow. Apple provisioning requires the appropriate Apple developer access.

Set the repository secret `EXPO_TOKEN` and repository variable `EXPO_PROJECT_ID`. The project ID must identify the same Expo project used to configure credentials. Set the same `EXPO_PROJECT_ID` in the EAS preview and production environments so the remote build embeds the update URL.

Run **Mobile installable builds**, choose a platform and preview/production profile. The uploaded `mobile-build-results` JSON contains EAS build results and artifact URLs. Download the binary from the successful build; do not share credential material. EAS access and build capacity are prerequisites. Store submissions remain explicit separate operations.

Preview and production builds use `https://estatedesk.co.ke`. Deploy and verify the matching backend first; never test destructive workflows against real customer records.

### Coordinate app updates

Set the release version with `npm run version:set -- <version>` before tagging the release commit as `v<version>`. The tag builds production iOS and Android binaries and desktop artifacts for Windows, macOS, and Linux. Deploy the matching backend and web UI from that commit. Desktop and installed web clients load the hosted UI, so web UI changes arrive on their next navigation or launch.

Install and distribute an update-enabled native binary once for each platform. When a stable GitHub release is published, the workflow sends its JavaScript bundle to the EAS `production` channel. The Expo project must have a production environment with `EXPO_PUBLIC_API_URL=https://estatedesk.co.ke`. The runtime fingerprint gates compatibility with the installed binary. An app opens from its local bundle while it checks for an update and applies a downloaded update on a subsequent launch. Distribute new signed binaries through TestFlight/App Store and Google Play when the native runtime changes.

### Tell users what changed

For each user-visible change, add a notice to the [product update catalog](../apps/web/src/features/updates/catalog.ts) in the release commit. Use `ALL` for system-wide changes or list each affected role, such as `SUPER_ADMIN` and `LANDLORD`. Give each notice its own stable ID. Web, desktop and native apps share read receipts, so acknowledging an update on one device also clears it on the others after refresh.

## Desktop builds

Run **Cross-platform artifacts**. Download the per-operating-system artifacts after each job succeeds. Manual runs can produce unsigned review builds. Release tags require configured publisher certificate secrets for Windows and Developer ID signing and notarization on macOS.

On a target development OS, `npm run desktop:package` writes to `apps/desktop/release`. Desktop loads the hosted backend. Windows and macOS use the hosted update feed after it is populated. Ubuntu package upgrades are manual.
Upload the signed Windows setup executable to public HTTPS storage. Set `WINDOWS_DESKTOP_INSTALLER_URL` in the web deployment to the direct `.exe` URL, then rebuild the web app to enable the button on `/downloads`. Set `IOS_APP_STORE_URL` and `ANDROID_GOOGLE_PLAY_URL` to the published store listings as each mobile app launches. The Downloads page shows **Coming soon** for any platform without a valid release URL. Update the README download table when publishing each public link.

Publish signed installer payloads and their update manifests to the hosted desktop update feed. Linux package upgrades remain manual.

## Acceptance before distribution

Install and uninstall each binary on its target operating system. Verify role sign-in, organization switching, session revocation, upload/download, printing or PDF sharing, network recovery, keyboard and screen-reader access. On mobile also verify camera/file permissions, CSV picker cancellation and invalid files, push delivery, and saved-draft recovery after an offline restart.

Record device, OS, application version, backend version, date and outcomes. A successful build or source smoke test does not substitute for installed-device acceptance.

## Current execution constraints — 18 November 2026

The inspected Linux environment has Linux desktop artifacts. Android doctor reports missing Java, platform/build tools, NDK, CMake and a device. iOS compilation requires macOS or cloud builds. GitHub authentication works with network access; the repository has no signing/Expo secrets or project variables configured. Signed Windows/macOS/mobile artifacts and physical-device acceptance have not been established.

## Signed desktop workflow

Select `signed=true` in **Cross-platform artifacts** to require signing rather than silently produce unsigned Windows/macOS installers. Configure `WINDOWS_CSC_LINK` and `WINDOWS_CSC_KEY_PASSWORD` for Windows. Configure `DESKTOP_CSC_LINK`, `DESKTOP_CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID` for macOS signing and notarization. Certificate links may contain the certificate representation supported by electron-builder; keep them in protected secrets. Linux packages remain unsigned review artifacts. Signed workflow execution has not yet been verified with publisher credentials.

## Scheduled delivery

Vercel configurations keep daily schedules only, so Hobby deployments are accepted. Frequent notifications use the separate `.github/workflows/notifications.yml` scheduler (opt-in) or a VPS scheduler calling `/api/cron/notifications` with `CRON_SECRET`. This invokes reminder generation, lease-signing lifecycle processing, queued channel delivery and native push receipt reconciliation. Deployment must support this schedule and supply `CRON_SECRET` and the relevant provider credentials. Configure the scheduler URL/secret and explicitly enable it before relying on delivery. The source configuration does not establish that the deployed scheduler has run successfully.

The notification scheduler also sends customer emails for public demo appointments and reminders for demo-linked trials ending within two days. Apply the workflow migration and configure `RESEND_API_KEY`, `EMAIL_FROM`, and the notification scheduler before relying on these emails. Platform Admin → Demo requests shows recent delivery statuses.

### Verification on 4 December 2026

- GitHub's 12 most recent notification dispatch runs were skipped. Record a successful scheduled run and its matching application job ID before trusting automatic delivery. An alternate scheduler still needs its own run evidence.
- Use disposable recipients to test payment reminders, lease-signing reminders, demo scheduling or rescheduling, and trial expiry. Record the originating event, job run, provider acceptance, final receipt or observed arrival, any duplicate delivery, and the result of one controlled failure. Confirm the responsible operator receives the alert.
- Email and WhatsApp queue failures can be retried by an authorized operator. Demo email retries use backoff. Native push reconciles Expo receipts and records uncertain submissions for review. An accepted push ticket alone does not establish device delivery. The scheduled dispatcher currently excludes browser web push, so web-push acceptance remains open.

### Installed release evidence

| Target | Evidence to record |
| --- | --- |
| Android and iOS | Signed binary and store submission or review IDs, install and upgrade from the prior distributed build, and results on physical devices. Exercise biometric enrollment, cancellation and fallback, push receipt and opening, camera and file pickers, signature submission, screen readers, and saved-draft recovery after an offline restart. |
| Windows and macOS | Signed installer and upgrade versions, publisher verification, macOS Gatekeeper and notarization results, hosted update from an older version, and successful uninstall. Verify compact sign-in against the deployed backend revision. |
| Ubuntu | Package checksum and install, manual upgrade and uninstall results. Verify compact sign-in against the deployed backend revision. |

The cross-platform review run produced unsigned Windows, macOS and Ubuntu artifacts and Android/iOS JavaScript bundles. GitHub listed no Mobile installable builds runs or releases, and the public Windows and macOS update manifests returned HTTP 404. Hosted sign-in with `?source=desktop` still returned the standard workflow panel and lacked the compact layout marker. Record the approved download URLs and validate the deployed sign-in, manifests and signed payloads from packaged clients before distribution. [Cross-platform review run](https://github.com/Dennis-Mwangi-kinyua/estatedesk/actions/runs/47154846050)

## Outstanding acceptance and feature work

- Native provider accept/decline/completion submission is now implemented in Today. Native inventory create/edit/delete was already present; focused authorization checks pass. Installed-device acceptance remains outstanding.
- Desktop camera/notification consent and Windows/macOS update code are implemented. Protocol handling, remote push delivery and live signed update acceptance remain outstanding.
- Windows/macOS and mobile signing builds need configured publisher accounts; all target binaries need installed-device acceptance.
- The production dependency audit on 18 November reported 33 advisories: 28 high, 3 moderate and 2 low. Suggested fixes include incompatible major-version changes; no forced upgrade was applied. Review the affected dependency chains and provider compatibility before release.
- The installer workflows are visible in GitHub Actions. Verify their runs against the selected release commit and signing configuration.

## Desktop permissions and updates — 18 November 2026

The trusted main window can request camera-only capture and desktop notification permission through explicit native consent. Microphone, screen capture, foreign origins and embedded frames are denied. Grants last for the window session and are cleared when navigating to login. OS camera approval is still required. Desktop notification permission does not establish remote web-push support or delivery.

Packaged Windows/macOS clients check for updates at startup and every six hours, and expose Help → Check for updates. Download and restart each require confirmation. Publish signed installer/update files and manifests to `https://estatedesk.co.ke/downloads/desktop/` before relying on updates. The workflow retains ZIP, YAML and blockmap artifacts alongside installers. Linux package updates remain manual. A working feed and signed target-platform update acceptance are still required.

Implementation references: [Electron permission handling](https://www.electronjs.org/docs/latest/api/session) and [electron-builder updates](https://www.electron.build/v26/docs/features/auto-update/).
