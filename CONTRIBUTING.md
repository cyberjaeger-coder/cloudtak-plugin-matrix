# Contributing

Bug reports and pull requests are welcome. For a vulnerability, follow
[SECURITY.md](SECURITY.md) instead of opening a public issue.

## Before you open a pull request

```sh
npm ci
npm run check && npm run lint
npm run build && npm test

cd element-module
npm ci
npm run check && npm run build && npm test
```

- Keep the plugin generic: no deployment's names, addresses or configuration in the repository.
- A change in behaviour comes with a test and a line in `CHANGELOG.md`.
- The two security properties in `SECURITY.md` are not negotiable: the plugin never reads chat
  content, and the map accepts a request only from the chat's own address and frame.

## Contributor terms

The project is published under AGPL-3.0-only. Its copyright holder,
[cyberjaeger-coder](https://github.com/cyberjaeger-coder) ("the maintainer"), wants to stay able to
choose the licence of future versions. So that contributions do not take that ability away, a
contribution is accepted only on these terms:

1. **It is yours to give.** You wrote the contribution yourself, or you have the right to submit
   it under these terms (for example, your employer allows it).
2. **You keep your copyright.** Nothing here transfers ownership.
3. **Licence to everyone.** You license your contribution to the public under AGPL-3.0-only, the
   same as the rest of the project.
4. **Additional licence to the maintainer.** You also grant the maintainer a perpetual, worldwide,
   non-exclusive, royalty-free, irrevocable licence to use, reproduce, modify, distribute and
   sublicense your contribution as part of this project under any licence terms the maintainer
   chooses for future versions, including terms other than AGPL. This covers any patent claims you
   can license that your contribution necessarily infringes.
5. **No warranty.** You provide the contribution as it is.

Versions already published under AGPL-3.0-only stay available under it; these terms do not let
anyone take that back.

To agree, keep this line in your pull request's description:

> I agree to the contributor terms in CONTRIBUTING.md.

A pull request without it cannot be merged.
