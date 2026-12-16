# Switcher keyboard tests

Run from this directory with Node 22.18+ and npm.

```sh
npm ci
npx playwright install chromium --only-shell
npm test
```

On Linux CI add `--with-deps` to the install command for Chromium system libraries.

The fixture bundles the real development switcher, config and store in memory.
Playwright serves a host page locally through request interception. Tailwind
3.4.19 and 4.3.5 compile the template with an unlayered `button { outline: none }`
reset. A third case places the v4 reset in `@layer base`.

Before the fix, Chromium reported `outline-style: none` on all ten controls and
Expand under both unlayered resets. The v4 base case kept a solid 2px outline.
Both toggles lost focus to the body in every case.

The tests start with focus outside the switcher, traverse in both directions,
and check the replacement button immediately after Enter and Space. On white
and black pages they sample the two 2px bands above each focused button.
The [two-color indicator](https://www.w3.org/WAI/WCAG22/Techniques/css/C40)
keeps a contrasting edge on either background. Its rule stays unlayered because
[normal unlayered styles outrank layered utilities](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Introduction#author_styles).
