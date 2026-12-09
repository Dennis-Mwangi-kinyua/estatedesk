# EstateDesk visual system

EstateDesk uses deep estate green (`#14634e`) as its primary brand color, white surfaces, a soft neutral green canvas, and dark green text. The same light palette drives desktop web, mobile web/PWA, and the native iOS and Android application. Web dark mode uses green-tinted surfaces and a lighter green action color with dark text.

## Source of truth

Edit `packages/design-tokens/tokens.json`, then run `npm run design:tokens`. Commit both generated files. `npm run design:check` detects drift between the web and native output. Do not edit generated files directly. The native theme remains light to match its current Expo configuration; dark native behavior requires a separate implementation.

## Controls and layout

- Primary: the main action on a page, solid green.
- Secondary/outline: supporting actions, soft or white surfaces.
- Ghost/link: navigation and low-emphasis actions.
- Destructive: red with an explicit action label.
- Status: preserve warning/error/success meaning; never rely on color alone.

Shared web controls have a minimum 44px height and native controls use 50px. Use 12px control radii, 18px cards, and 24px larger panels. Space content in multiples of 4px. Keep native system typography and the web system font stack; inputs remain at least 16px to avoid iOS focus zoom. Keep visible keyboard focus and respect reduced motion. Preserve safe-area insets and existing responsive navigation.

Role dashboards share the same control and status colors. Header accents give tenant, landlord, caretaker, finance, security, and platform workspaces a visual identity. Semantic stickers pair tinted artwork with nearby text in page headers, workflow steps, and summary cards. On native, emoji labels resolve to bundled vector artwork so the same task has the same icon on both platforms.

## Verification

The design-token test checks normal text contrast at 4.5:1 and input/focus contrast at 3:1 for both palettes. Theme cascade browser tests exercise the actual combined CSS in desktop and phone viewports, with light/dark themes, control variants, and keyboard focus. These checks cover the shared system; they do not establish full WCAG conformance for every route or replace native device testing.

The Quality workflow runs `npm run design:check`, web type checking, and a focused desktop and mobile Chromium smoke suite for public navigation, sign-in, and workspace navigation. Run the focused suite locally with `npm run test:e2e -- --test-list tests/e2e/shared-ui-smoke.txt`. Quality also provisions PostgreSQL and seeds fictional accounts for the authenticated role and lifecycle checks in the full browser suite.

## Adoption

Prefer semantic Tailwind classes (`bg-primary`, `text-primary-foreground`, `bg-card`, `text-muted-foreground`) and the shared Button component. Native components should use `mobileTheme` rather than hardcoded colors. Legacy page-specific decorative colors still need individual review when those pages are redesigned.

## Web architecture

- Route files own route metadata and assemble features. Use the route layout for chrome shared by an entire route tree. Public pages with a page-specific navigation state can use `PublicPage`, which owns the header, main landmark, and footer.
- `components/ui` owns generic controls and their variants. `components/shared` owns cross-feature workspace states and presentation. Feature folders own workflows, data requirements, and business rules. Keep access checks in the server entry point.
- `PublicContainer` owns public-page gutters and widths. Sections own their vertical rhythm and surface treatment. Cards own their internal spacing. Use the public primary and secondary action classes for CTA links, and use `Button` for in-page actions.
- A component owns its responsive behavior and uses the semantic palette. Use global styles for resets, token wiring, and universal accessibility rules. Where older screens rely on global utility remapping, remove those rules after migrating and verifying their consumers.
- Workspace navigation definitions supply destinations and visibility. The workspace navigation components own presentation, focus behavior, and active-link display. A mobile dock can show a subset of the workspace's routes while the drawer exposes the full available navigation.
- The parser-blocking `public/theme-init.js` restores the saved theme before paint. The React theme provider applies changes during the session. Browser checks should exercise the actual served script and both selected themes.
- For a migrated surface, verify light and dark at phone and desktop widths. Check long labels, horizontal overflow, keyboard focus, reduced motion, and loading, empty, error, and mutation states relevant to the route.
