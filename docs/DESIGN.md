# Panara design guide

Design for scoring on a phone at the range. Use the [page map](ARCHITECTURE.md#page-map) to find the closest existing screen before designing an interaction.

## Mobile-first behavior

- Start with touch and short screens. Check affected flows at **320 × 568** for constrained height and **390 × 844** for a typical phone. Use touch emulation when checking scoring gestures.
- Keep core scoring actions easy to reach. Preserve access to the selected arrow, end navigation, and the next action when twelve slots, notes, or long labels are present. Keep primary touch controls at least **44 px** high, following the existing scoring controls.
- Follow the app shell's safe-area and scroll padding. The bottom tabs are visible on mobile outside active scoring. During an active session, the session controls take over. Desktop uses the header navigation. Check desktop usability when affected and treat layout refinements as secondary.
- Check light and dark themes, visible keyboard focus, and pertinent empty, disabled, loading, error, and retry states. Preserve focus when dialogs close and support reduced motion. Keep the target understandable and usable when the 3D arrow layer is unavailable or disabled.

Existing phone scenarios are in [target-scoring.spec.ts](../tests/e2e/target-scoring.spec.ts), [target-device.spec.ts](../tests/e2e/target-device.spec.ts), and [quick-scoring.spec.ts](../tests/e2e/quick-scoring.spec.ts).

## Visual foundations

Use the locally bundled Inter font and the semantic theme tokens in [globals.css](../src/app/globals.css). Use Tailwind aliases such as `bg-background`, `bg-surface`, `text-ink`, `text-ink-muted`, `border-line`, `bg-primary`, and `text-on-primary` so controls follow both themes. Dark mode is set by `data-theme`. Target ring colors come from the session's target configuration.

Use the surrounding screen's spacing, typography, and button hierarchy. Keep visible UI copy in Indonesian. Follow the product's [terminology](PRD.md#terms-used-in-the-app) and preserve exact labels where they help users find a feature.

Use SVG components from [the shared icon directory](../src/components/icons) for all UI icons. Reuse an existing component for the same shape and use a prop for variants such as direction. When adding an icon with a new shape, create a dedicated SVG component in that directory and import it where needed. Favicons, app logos, and related brand assets use their own asset files.

Use `currentColor` by default so icons inherit the surrounding text color. Give a control an accessible name when its only visible content is an icon.

## Reuse before creating

Search for a shared component and for matching markup or styling in the closest feature. First reuse the established solution. Use a focused prop or named variant for a small difference, with the current behavior as the default. Extract shared markup and interaction when a second equivalent use makes the common interface clear. If those uses stayed inline, extract the component as part of adding a third equivalent use and migrate the matching callers. Distinct interactions can keep distinct components.

| Need | Reference to reuse |
| --- | --- |
| Labeled form field, button, or validation message | Use the `scoring-field`, `scoring-primary`, and `scoring-error` patterns from [target-scoring.css](../src/components/scoring/target-scoring.css) and the form in [ScoringSettings.tsx](../src/components/settings/ScoringSettings.tsx). |
| Short, visible list of exclusive options | Reuse [SetupOptionPicker](../src/components/scoring/SetupOptionPicker.tsx), which uses labeled radio inputs. The target preset picker with visual previews is [SetupTargetPicker](../src/components/scoring/SetupTargetPicker.tsx). |
| Tabs | Follow the keyboard and selected-state behavior in [SettingsTabs](../src/components/settings/SettingsTabs.tsx) or [HistorySessionTabs](../src/components/history/HistorySessionTabs.tsx). |
| Confirm or discard an action | Use [Alert](../src/components/Alert.tsx). It presents a bottom sheet on narrow screens and a centered dialog on wider screens, restores focus, and supports pending actions. |
| Notes and result details | Use [NoteEditor](../src/components/NoteEditor.tsx) and the shared summaries and end details in [PracticeDetails.tsx](../src/components/PracticeDetails.tsx). |
| Loading, empty, or recoverable error | Use [LoadingScreen](../src/components/LoadingScreen.tsx) for route and session loading. It uses the shared [SpinnerIcon](../src/components/icons/SpinnerIcon.tsx). Use [StatusCard](../src/components/StatusCard.tsx) for empty and recoverable error states and follow the task's existing retry path. |
| Navigation or target display | Reuse the shell in [layout components](../src/components/layout) and visual target in [TargetBoard](../src/components/scoring/TargetBoard.tsx). [End](../src/components/scoring/End.tsx) is the reference for an interactive scoring board. The board and magnifier share [ReticleIcon](../src/components/icons/ReticleIcon.tsx). |
