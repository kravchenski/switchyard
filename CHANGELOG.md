# Changelog

## [3.3.1](https://github.com/kravchenski/switchyard/compare/v3.3.0...v3.3.1) (2026-12-12)


### Documentation

* Arch install with paru, deck showcase and answers that finish ([c90b101](https://github.com/kravchenski/switchyard/commit/c90b10163b5117c0d83aabd0cf414a094b1880f1))
* install the Arch package with paru from the repository PKGBUILD ([ba458eb](https://github.com/kravchenski/switchyard/commit/ba458ebb66b587b913addb6286589b00d1ffb156))
* **readme:** show the deck styles and a sourced example deck, and explain answers that finish ([6845780](https://github.com/kravchenski/switchyard/commit/684578072023da9c5b6c5423ae01736ff019359b))


### Chores

* **aur:** update switchyard-bin to 3.3.0 ([cbcd013](https://github.com/kravchenski/switchyard/commit/cbcd0137e8061bec16658520278229831e079b1b))

## [3.3.0](https://github.com/kravchenski/switchyard/compare/v3.2.0...v3.3.0) (2026-12-12)


### Features

* **agents:** install the deck styles and teach the deck skill to pick one ([f7166fc](https://github.com/kravchenski/switchyard/commit/f7166fc3884f8e5da348803e24ab4802a80c120c))
* **decks:** add agenda and dashboard slides, stat cards on pictures and multi-series charts ([0c86709](https://github.com/kravchenski/switchyard/commit/0c86709585ec9c8751bcbc7e428f57d1c892bb7d))
* **decks:** add agenda, dashboard and stat card layouts ([974773f](https://github.com/kravchenski/switchyard/commit/974773fb293992223aff154ff1dd3e10bd2b17ed))
* **decks:** add eight named deck styles with a previewing gallery and styled pptx export ([1e91959](https://github.com/kravchenski/switchyard/commit/1e91959f91a417df6f879172aac36469fad93f92))
* **decks:** add named deck styles with a previewing gallery ([5811c26](https://github.com/kravchenski/switchyard/commit/5811c261b7e3070c28353d756131bdf3198b8761))
* **router:** continue an auto reply on the next model when it is empty, drops or stalls ([ac662d7](https://github.com/kravchenski/switchyard/commit/ac662d7b20a72c81095fbf631fe96875f7d5c8dd))
* **router:** keep only auto and continue a reply on the next model when it fails ([fbc46e6](https://github.com/kravchenski/switchyard/commit/fbc46e65790631f0264e5db9fcb36736ad900740))


### Bug Fixes

* **decks:** stop darkening pictures on dark deck styles ([5983297](https://github.com/kravchenski/switchyard/commit/5983297abc878780863d58476e0bd424f8efa663))


### Refactoring

* **agents:** drop the vision and agent aliases from agent model lists ([c0993a4](https://github.com/kravchenski/switchyard/commit/c0993a4be7f76eaf9ad98dfb99503d4ec2dd9a13))


### Documentation

* **decks:** describe the agenda, dashboard and stat card layouts in the deck skill ([a6c5d1e](https://github.com/kravchenski/switchyard/commit/a6c5d1e480b922e3fc1f070f3f2e8511f375ec2d))


### Chores

* **aur:** update switchyard-bin to 3.2.0 ([b86fef3](https://github.com/kravchenski/switchyard/commit/b86fef31aa6456e428a79fe9897be2626c136d6b))

## [3.2.0](https://github.com/kravchenski/switchyard/compare/v3.1.0...v3.2.0) (2026-12-12)


### Features

* **desktop:** dot-matrix app icon and docs for the security fixes ([d0b9ddd](https://github.com/kravchenski/switchyard/commit/d0b9dddbaf4dfc4c538134fa9742a2fd045131f3))
* **desktop:** use the dot-matrix mark from the top bar as the app icon and logo ([dbebbea](https://github.com/kravchenski/switchyard/commit/dbebbeabc43b3c1b529d056b11d3af5d5f4103ec))


### Bug Fixes

* **desktop:** show every connected provider on the yard ([f6a7813](https://github.com/kravchenski/switchyard/commit/f6a7813ab107425c24a91768986c538c86eb42a5))
* **desktop:** show every connected provider on the yard and grow it to fit their tracks ([e4f4def](https://github.com/kravchenski/switchyard/commit/e4f4deff4fff2ba6b71c8363ceaf5b27913dc27a))


### Documentation

* describe the instance check, peer checks, custom provider keys and file modes ([80f7fd0](https://github.com/kravchenski/switchyard/commit/80f7fd0a750f0481e1971b144a7dba59e87d3f82))


### Chores

* **aur:** update switchyard-bin to 3.1.0 ([433dcad](https://github.com/kravchenski/switchyard/commit/433dcad2029ed90dfe1270038310cdcb1038a575))

## [3.1.0](https://github.com/kravchenski/switchyard/compare/v3.0.0...v3.1.0) (2026-12-12)


### Features

* **desktop:** add SHA-256, HMAC and OS random bytes without new crates ([5bc6b43](https://github.com/kravchenski/switchyard/commit/5bc6b43eba5ac661b26768f5657c489f806ba364))
* **desktop:** keep the app and gateway running in the system tray ([cdbfd81](https://github.com/kravchenski/switchyard/commit/cdbfd8113d9d4dbe85cc5c0578348114f25aafca))
* **gateway:** let the desktop app verify the gateway with an instance key challenge ([beb8d02](https://github.com/kravchenski/switchyard/commit/beb8d02377a0e5b4ee7da0e95d5121b02d0dd85e))


### Bug Fixes

* **agents:** escape Codex TOML values and write agent configs for the owner only ([20b6f66](https://github.com/kravchenski/switchyard/commit/20b6f666e10e3c776d766a677bca12ec2a1af996))
* **agents:** retry when a model announces a command and writes it as text ([404f8f7](https://github.com/kravchenski/switchyard/commit/404f8f7fdd128ba338666eb94cd9a238af40dfa3))
* **browser-bridge:** accept the bridge WebSocket only from the extension origin ([9d68c9d](https://github.com/kravchenski/switchyard/commit/9d68c9d5de4827d938b56c8aad66c6a36e095bb9))
* **browser-bridge:** refuse MCP requests from web pages and non-JSON bodies ([7573169](https://github.com/kravchenski/switchyard/commit/75731699de801e6f3f3a34ec96228ad08428f89d))
* **browser-bridge:** take tools and results only from the socket that said hello and cap tool descriptions ([73d5f52](https://github.com/kravchenski/switchyard/commit/73d5f528cc1506172a1fa057a162856cecaf67bf))
* **desktop:** open links without cmd and only when the URL has no shell characters ([516e103](https://github.com/kravchenski/switchyard/commit/516e1035efaf3227ab9cbe438602071018e56094))
* **desktop:** open links without cmd, refuse network logo paths and send keys only to a proven gateway ([95d7725](https://github.com/kravchenski/switchyard/commit/95d7725fe43fda4defbbc13f118e74e8e9d7b24b))
* **desktop:** refuse network paths and remote file URLs when pasting a logo ([04a2cd4](https://github.com/kravchenski/switchyard/commit/04a2cd41acea2e57927ceb1431b6b76e4302ec42))
* **desktop:** send keys and tokens only to a gateway that proves its instance key ([6e57f01](https://github.com/kravchenski/switchyard/commit/6e57f0129869303be3f1d755a7c4c6bf8f9532b6))
* **desktop:** stop an external gateway only after it proves its instance key ([502e97b](https://github.com/kravchenski/switchyard/commit/502e97b61bbd2eea034c8ec15b93a5384ce9defc))
* **desktop:** verify the gateway before every request that carries a secret ([9fb9d14](https://github.com/kravchenski/switchyard/commit/9fb9d1426a0c77af0b9651e518689bb700b4339c))
* **gateway:** answer the instance check for loopback callers without the gateway key ([1bbdb06](https://github.com/kravchenski/switchyard/commit/1bbdb06ea3d0bcad557201ad1d6d24186e90e26b))
* **gateway:** check the peer address in the DeepSeek API and web UI, not only Host ([47b2a88](https://github.com/kravchenski/switchyard/commit/47b2a88dc0e8bb2bc6aa644b035460b60df81261))
* **gateway:** forward x-api-key auth from /v1/messages to the chat handler ([4b24ec8](https://github.com/kravchenski/switchyard/commit/4b24ec8b272f3e840b6eb8c3ec6eee454b1ff5c2))
* **gateway:** refuse model API calls from other web pages ([009383a](https://github.com/kravchenski/switchyard/commit/009383ae88ef1263b1f095d9c3dcefa1c4cc9a77))
* **gateway:** refuse model checks and refreshes sent by web pages ([c3a2b84](https://github.com/kravchenski/switchyard/commit/c3a2b84b158c369436c53f09e080696b36bf4a87))
* **providers:** keep custom providers away from environment API keys ([f7911df](https://github.com/kravchenski/switchyard/commit/f7911df88f955fc7e999eab435baff4d7e7471a9))
* **security:** accept the browser bridge only from the extension and refuse gateway calls from other web pages ([018a169](https://github.com/kravchenski/switchyard/commit/018a169ce6fd9ff6be482f7b90ff1c5264c169fa))
* **security:** keep environment keys from custom providers, check the peer on side servers and prove the gateway to the desktop ([754b4c2](https://github.com/kravchenski/switchyard/commit/754b4c2f65a9b23de023c03fa2720569d1f75e0c))


### Tests

* **gateway:** type the server fetch with its peer argument ([dd7f541](https://github.com/kravchenski/switchyard/commit/dd7f5418e7c8c27a056638d0826072f03bc099e4))
* **providers:** give the custom provider in the flagship test a saved key ([d5a8493](https://github.com/kravchenski/switchyard/commit/d5a8493a28428d3378ce6969d4e97663844de113))


### Chores

* **aur:** update switchyard-bin to 3.0.0 ([d3557b7](https://github.com/kravchenski/switchyard/commit/d3557b7233e83f32a5fde63596a410d60dc3280f))

## [3.0.0](https://github.com/kravchenski/switchyard/compare/v2.22.1...v3.0.0) (2026-12-12)


### ⚠ BREAKING CHANGES

* **desktop:** manage keys and agents through the gateway admin API instead of the accounts sidecar
* replace the accounts and agent setup CLI with a gateway admin API
* **desktop:** dot-matrix yard home, top bar, splash and Fliege Mono
* **desktop:** pixel and mono restyle with a four-color palette
* **desktop:** soft redesign with Home, a provider grid and fewer pages
* **desktop:** remove the Accounts page and browser sign-in
* remove the headless browser and call DeepSeek directly with a pasted token
* **providers:** remove the Qwen, GLM and Kimi web chats
* **providers:** remove the Arena web chat from the gateway
* **providers:** remove GitHub Models, retired on 2026-07-30

### Features

* **agents:** build science decks as atlas plates around real segmented 3D models ([cbb3899](https://github.com/kravchenski/switchyard/commit/cbb3899ffed35b67c306ba933b466fd1ca18f4c8))
* **agents:** connect pi to the browser tools, a deck skill and Muse Ember ([c33bf31](https://github.com/kravchenski/switchyard/commit/c33bf31bcf22e605a2f96c63b09aa772f54c5adf))
* **agents:** find credited pictures on Wikipedia, Commons, NASA and Openverse and export science decks to PowerPoint ([d56948c](https://github.com/kravchenski/switchyard/commit/d56948c2a8f7518b2b0f7275041a1d284e9db3bd))
* **agents:** let science decks ask the audience to predict before a tour step and reveal points one at a time ([48e18b4](https://github.com/kravchenski/switchyard/commit/48e18b43529fd870fa1afa3a1d162878510350e7))
* **agents:** let topic plates quiz the reader on finding and naming parts and isolate a selected part ([f0616ed](https://github.com/kravchenski/switchyard/commit/f0616ed3b13dda41212d0e9c5697e5ec40263035))
* **agents:** list every NVIDIA flagship in the fallback agent config ([068016b](https://github.com/kravchenski/switchyard/commit/068016b13f8b9963c123a35e5d361f01b90dd2f1))
* **agents:** show topic plates as a full-size model with a one-step tour, a part card, a parts search and a control dock ([d752f9f](https://github.com/kravchenski/switchyard/commit/d752f9f819c47d6c1657e02580fb9c7c6bf9c801))
* **bench:** add a large project, a design deck and web research tasks ([9a26ee9](https://github.com/kravchenski/switchyard/commit/9a26ee9d0f8c2e4cd4eea833d400f63655f60a46))
* **bench:** keep the files each task ended with ([db17a3c](https://github.com/kravchenski/switchyard/commit/db17a3c2738745e81dfb0b89b8fe143ec1908b16))
* **bench:** measure how well each model works as a coding agent through the gateway ([31f7f26](https://github.com/kravchenski/switchyard/commit/31f7f265abb262caad37e1a6a268a2bd0abaabaa))
* **bench:** measure how well each model works as a coding agent through the gateway ([203c5d1](https://github.com/kravchenski/switchyard/commit/203c5d1790ee1bcdab1ceb306a219b90e17fe196))
* **decisions:** answer decisions and pick agent tools with Perplexity Decider v1.3 ([568f6e5](https://github.com/kravchenski/switchyard/commit/568f6e560cf75dca834ccc094a40328c9338f4b2))
* desktop-only Switchyard with an admin API, new desktop design, flagship auto and science decks ([76677cc](https://github.com/kravchenski/switchyard/commit/76677cc40984b345c23f4165b620698f3b2d056a))
* **desktop:** add a design system and apply it to the shell and provider page ([02bdeac](https://github.com/kravchenski/switchyard/commit/02bdeac7568a34db4cc3f91f0455ae007a17a2ee))
* **desktop:** add empty states and a segmented theme control ([4955ab1](https://github.com/kravchenski/switchyard/commit/4955ab19d3ad7a3fc332a780a1a1be9dc69f3f7e))
* **desktop:** dot-matrix yard home, top bar, splash and Fliege Mono ([45055cc](https://github.com/kravchenski/switchyard/commit/45055cc5fabbcf2b93a6284809ea87713801bd1f))
* **desktop:** paste, choose or drop a logo picture, also when adding your own provider ([1e9b082](https://github.com/kravchenski/switchyard/commit/1e9b08208cafed1cd22aeee29a7b0c0241877962))
* **desktop:** pixel and mono restyle with a four-color palette ([acaaf2b](https://github.com/kravchenski/switchyard/commit/acaaf2b0cf030bf5548df559b67726ff75bad76f))
* **desktop:** soft redesign with Home, a provider grid and fewer pages ([45f483d](https://github.com/kravchenski/switchyard/commit/45f483d8895910cc624b17a2e87f1cd48aace140))
* **desktop:** spring tabs and toasts, provider keys, picture logos in brand colors and a raster wordmark ([07f4185](https://github.com/kravchenski/switchyard/commit/07f418562d9ac08e210cd5ba4065dddd473baa18))
* **models:** count Meta Muse Ember as a flagship ([fdb5f9a](https://github.com/kravchenski/switchyard/commit/fdb5f9a05fddad706bba80fea6e659e03dcfa4e3))
* **providers:** offer only flagship models from API providers ([7c6bb7a](https://github.com/kravchenski/switchyard/commit/7c6bb7a0cf897e1b45b31539f99fea813a315d05))
* **providers:** serve GLM-5 and DeepSeek V4 flagships from Z.AI, BigModel and Cloudflare ([a92629a](https://github.com/kravchenski/switchyard/commit/a92629ae020ec2dbd5df3818612416cbafd2049e))
* **router:** rank a model lower when a hedged request outruns it ([289d91a](https://github.com/kravchenski/switchyard/commit/289d91a77700583cfb3b60fedea24d2769267f73))
* **router:** start the next auto route when the first stays silent ([a30ddf1](https://github.com/kravchenski/switchyard/commit/a30ddf1919adbd66aa2c0c64355b076d058c2d57))


### Bug Fixes

* **agents:** embed deck data in the page script instead of reading it back from the DOM ([21e7e61](https://github.com/kravchenski/switchyard/commit/21e7e61afc6e9e165a65ab753db001639f5d589a))
* **agents:** escape single quotes and the figure number in deck pages ([9d70ec5](https://github.com/kravchenski/switchyard/commit/9d70ec5004f9acd20f7556451180012b8befd668))
* **agents:** parse LFM tool calls and bound decision latency ([e618014](https://github.com/kravchenski/switchyard/commit/e6180148aace3682e2c2c221e0db37363ca30f46))
* **agents:** write deck reports and pages as UTF-8 with LF line endings on Windows ([580b6c6](https://github.com/kravchenski/switchyard/commit/580b6c6e49f9df07bff115047d5d11d7a4464a51))
* **bench:** name an empty model reply in the failure reason ([2a8b823](https://github.com/kravchenski/switchyard/commit/2a8b823374572e48a63449b13b4a942a60f90b0c))
* **bench:** report gateway errors apart from failed tasks and skip a provider that is down ([983c0a2](https://github.com/kravchenski/switchyard/commit/983c0a2395fdbf26974372000d150577c6a6484d))
* **bench:** resolve the project root before checking that a file stays inside it ([6020f72](https://github.com/kravchenski/switchyard/commit/6020f72759df71e2d0e451784b6a123cea776c1b))
* **bench:** treat timeouts as provider errors and keep the start of each final answer ([a0acb25](https://github.com/kravchenski/switchyard/commit/a0acb25595d4889470a02c846acc4871d7c743a5))
* **cloudflare:** drop the paid and retired Workers AI models ([d7f854d](https://github.com/kravchenski/switchyard/commit/d7f854db864fa2afbe69b0d51b207cc3a95edffd))
* **decisions:** parse LFM tool calls, bound decision latency and reserve a thinking budget ([aa65c98](https://github.com/kravchenski/switchyard/commit/aa65c9853ec564ead208053bb5d24efc1cef0320))
* **decisions:** reserve thinking budget for reasoning models ([f475f68](https://github.com/kravchenski/switchyard/commit/f475f6842d6587ca9aaf634a32c2e16cbdaf52ce))
* **deps:** update cookie to 0.18.3 ([65b8736](https://github.com/kravchenski/switchyard/commit/65b873657d6412fb0abaa5c0721959de52f8abb3))
* **deps:** update smol-toml past the quadratic parse advisory ([2a6a29e](https://github.com/kravchenski/switchyard/commit/2a6a29e81c0ead623befd13589093f7223a55c80))
* **desktop:** draw small provider marks as pixel logos so providers without an svg show one ([b806d4c](https://github.com/kravchenski/switchyard/commit/b806d4ce0b2a3c844070d6194dac45ae0d903981))
* **desktop:** read Windows file URLs and drive paths when pasting a logo ([a70a060](https://github.com/kravchenski/switchyard/commit/a70a060ad91138bba5edabc105b26d2290126524))
* **desktop:** show status only on problems, drop internal details and use one latency unit ([edc7d88](https://github.com/kravchenski/switchyard/commit/edc7d886bbb6012f35e3ccc2baf1f8928e8dda8a))
* **desktop:** show the last known providers on the splash right away instead of waiting for the gateway ([e3506d9](https://github.com/kravchenski/switchyard/commit/e3506d907c19e1216d768d1158d9c6362e964d27))
* **desktop:** start the gateway on launch so providers and saved accounts show without pressing Run ([2546dd4](https://github.com/kravchenski/switchyard/commit/2546dd4387696536eda1b6b1b9d081f601e53805))
* **gateway:** accept admin changes only from this machine unless a gateway key is set ([d362e6a](https://github.com/kravchenski/switchyard/commit/d362e6a1e5c784c3f963afdfc816d86ffe0da1cd))
* **gateway:** judge local requests by the connection address instead of the Host header ([f9272d6](https://github.com/kravchenski/switchyard/commit/f9272d62892806d5cb4da8d15d44dbf1688dc515))
* **gateway:** let docker compose reach the gateway through the Docker bridge with TRUSTED_PEERS ([9fb511b](https://github.com/kravchenski/switchyard/commit/9fb511b23819c1142a1f41abe23a0b9b3663739c))
* list and remove saved DeepSeek tokens in the desktop app and drop unused exports ([40064cd](https://github.com/kravchenski/switchyard/commit/40064cd0f82bffb6863b39abbd039f2b4db47302))
* **models:** stop rating MiniMax and Gemini as small models ([037900f](https://github.com/kravchenski/switchyard/commit/037900f01ef7b7d88550b329d35688488eabb068))
* **nvidia:** fall back to the models NVIDIA still serves for free ([3cd891a](https://github.com/kravchenski/switchyard/commit/3cd891a36f9c82a431b12960cc95770dc7179ad5))
* **opencode-zen:** link to the generic key page instead of one workspace ([778d331](https://github.com/kravchenski/switchyard/commit/778d3311e822c74787add08920e702a0258adcf3))
* pass the type check again after the CLI removal ([1471236](https://github.com/kravchenski/switchyard/commit/1471236c6627de39c99570a8fcf802bd3888cf81))
* **providers:** list only the free GLM flash models from Z.AI and BigModel ([1ca6dd1](https://github.com/kravchenski/switchyard/commit/1ca6dd1d9c3e687ee4d1ff7ca13a0906be5d5620))


### Refactoring

* **bench:** keep the tool list helper private ([44aa052](https://github.com/kravchenski/switchyard/commit/44aa052a9b01c776fb87c8e5f49e7c335873b703))
* **desktop:** drop the unused provider kind label ([66bd84d](https://github.com/kravchenski/switchyard/commit/66bd84d41daf1130300ad612d2bbacad4c7ee60c))
* **desktop:** manage keys and agents through the gateway admin API instead of the accounts sidecar ([2d7e50a](https://github.com/kravchenski/switchyard/commit/2d7e50ad395dceee858c7000458b357c86916902))
* **desktop:** remove the Accounts page and browser sign-in ([ae0a6b7](https://github.com/kravchenski/switchyard/commit/ae0a6b7703ff8f89dd3cb76faeeb75d24cc1473b))
* **desktop:** remove the Arena web chat ([b636ae9](https://github.com/kravchenski/switchyard/commit/b636ae9d763305a0b52b928c175d165f99312eee))
* **providers:** drop untested flagship branches and cover providers without a filter ([f828808](https://github.com/kravchenski/switchyard/commit/f8288087d1039d1707ff446e7d7539623128b34b))
* **providers:** remove GitHub Models, retired on 2026-07-30 ([6471f7b](https://github.com/kravchenski/switchyard/commit/6471f7b0be4cb04172665d91adb6f0d2695279f7))
* **providers:** remove the Arena web chat from the gateway ([c645e5f](https://github.com/kravchenski/switchyard/commit/c645e5f98ce4a6cf3bc1959f059cf91db0355d07))
* **providers:** remove the Qwen, GLM and Kimi web chats ([6639bc1](https://github.com/kravchenski/switchyard/commit/6639bc1140940ab06cf3864fd4f303ae33fe50c1))
* remove the headless browser and call DeepSeek directly with a pasted token ([69f747d](https://github.com/kravchenski/switchyard/commit/69f747dd1c0159c54e166f7bb1a76f59c1c2f0a5))
* replace the accounts and agent setup CLI with a gateway admin API ([58ddde3](https://github.com/kravchenski/switchyard/commit/58ddde3263bc2d92892824e8e559ff323151b258))


### Documentation

* describe the browserless setup and the DeepSeek token sign-in ([bc9c1e9](https://github.com/kravchenski/switchyard/commit/bc9c1e90633c178f0dd2ca7c377fce1deef7f908))
* **desktop:** describe the soft design system ([272b6cb](https://github.com/kravchenski/switchyard/commit/272b6cb1e84f74880bb90502cb99dc037d84b73f))
* drop Arena from the provider lists ([865cba0](https://github.com/kravchenski/switchyard/commit/865cba0a29e0ad288262d5ed092d623af7281c41))
* redo the README around the new desktop app with a startup video, an app tour, theme-aware screenshots and the science decks ([29e6b27](https://github.com/kravchenski/switchyard/commit/29e6b27e0d2159b2f12793fa7d8359402a17fb46))


### CI

* **desktop:** give AppRun execute permission for everyone so appimagetool packages the AppImage ([1eb5e73](https://github.com/kravchenski/switchyard/commit/1eb5e73b9222b7fc20aade25504063f3e3f00def))
* **desktop:** stop checking the removed accounts sidecar ([a924c53](https://github.com/kravchenski/switchyard/commit/a924c53042a1c72091120467694288ddc8051ca6))


### Chores

* **aur:** update switchyard-bin to 2.22.1 ([1876cd4](https://github.com/kravchenski/switchyard/commit/1876cd43a4745945508fd3ae3a21cd1c7bf46bd4))

## [2.22.1](https://github.com/kravchenski/switchyard/compare/v2.22.0...v2.22.1) (2026-11-14)


### Bug Fixes

* **accounts:** free the gateway browser profile while signing in ([7ebfe92](https://github.com/kravchenski/switchyard/commit/7ebfe925e1e5d4eb51c19b4a2ab0e3d221283272))
* **accounts:** free the gateway browser profile while signing in ([dfc4876](https://github.com/kravchenski/switchyard/commit/dfc48765ae30078020ba1e58b19b145663492d85))
* **agents:** mark image input from what the gateway reports for each model ([b2d92a5](https://github.com/kravchenski/switchyard/commit/b2d92a504f239e1b2219f148f5cfcab6602f4d39))
* **agents:** mark image input from what the gateway reports for each model ([a8e893f](https://github.com/kravchenski/switchyard/commit/a8e893ff3ea203c0dff1572374e3b46699484a54))
* **gateway:** close the DeepSeek bridge browser on shutdown ([18c4e39](https://github.com/kravchenski/switchyard/commit/18c4e39d7223baa2187dc8005eb7b849f3003a23))
* **gateway:** close the DeepSeek bridge browser on shutdown ([b0d78f1](https://github.com/kravchenski/switchyard/commit/b0d78f102a656d8ac0fe10fa47ae8bb1253c1411))
* **keys:** report rejected API keys and keep them out for six hours ([3c90f9e](https://github.com/kravchenski/switchyard/commit/3c90f9e426b21188c6ec20267d12eee5d8b3f811))
* **keys:** report rejected API keys and keep them out for six hours ([fdb97cd](https://github.com/kravchenski/switchyard/commit/fdb97cd0770c34637a673b684c5ff07bc814bb1e))
* **router:** send agent requests to the fastest reliable web chat first ([b992c6e](https://github.com/kravchenski/switchyard/commit/b992c6ec33ae668ff82b930b0ea1a5a39c3b7f94))
* **router:** send agent requests to the fastest reliable web chat first ([5af24ed](https://github.com/kravchenski/switchyard/commit/5af24ed12e9b86d02c82800be85155e59220c1be))


### Performance

* **deepseek:** reuse uploaded images and poll file status faster ([5e04ac8](https://github.com/kravchenski/switchyard/commit/5e04ac85eb7178f606b82dc014f84ceab5fe26c2))
* **deepseek:** reuse uploaded images and poll file status faster ([16441f2](https://github.com/kravchenski/switchyard/commit/16441f25364b504fb4ca2051836f9304bcb203ef))


### Documentation

* lead the README with install steps, agent and vision demos, providers and an FAQ ([f296e2f](https://github.com/kravchenski/switchyard/commit/f296e2ffffc9ec93b53877fbe182f42c467359cd))
* lead the README with install steps, agent and vision demos, providers and an FAQ ([0de83d0](https://github.com/kravchenski/switchyard/commit/0de83d0689add7d1af93ba217c4133c686214881))


### Chores

* **aur:** update switchyard-bin to 2.22.0 ([dcc7ce4](https://github.com/kravchenski/switchyard/commit/dcc7ce4a31d569e5f999bd81b19310c6d725281f))

## [2.22.0](https://github.com/kravchenski/switchyard/compare/v2.21.1...v2.22.0) (2026-11-03)


### Features

* **gateway:** describe images for models that cannot see them ([1e2cd86](https://github.com/kravchenski/switchyard/commit/1e2cd86d4dd1fa30bd4af40a3f5a8e6cb138d407))
* **gateway:** describe images for models that cannot see them ([b7927d4](https://github.com/kravchenski/switchyard/commit/b7927d43da3bb0cedd85a90dcf8cbbe80f6c8609))


### Bug Fixes

* **deps:** update hono and zod to patched versions ([90acd8b](https://github.com/kravchenski/switchyard/commit/90acd8b5d84e05556f95faa298a1f0cb7b6e5467))
* **deps:** update hono and zod to patched versions ([99be921](https://github.com/kravchenski/switchyard/commit/99be9210a8a9d89648726e342e690f7eb03db7d0))
* **desktop:** update rustls to 0.23.46 ([e1ff5c4](https://github.com/kravchenski/switchyard/commit/e1ff5c440bba64d80a5d20d39d1b9b7c2c89d3db))
* **desktop:** update rustls to 0.23.46 ([f79c051](https://github.com/kravchenski/switchyard/commit/f79c051fee20d029dfa3814034bb5721ef695242))


### Chores

* **aur:** update switchyard-bin to 2.21.1 ([8107e55](https://github.com/kravchenski/switchyard/commit/8107e55845c9f1f5ad94932e6bd632e1a9308891))

## [2.21.1](https://github.com/kravchenski/switchyard/compare/v2.21.0...v2.21.1) (2026-10-14)


### Bug Fixes

* **accounts:** recover vault secrets and preserve keys across desktop updates ([76c8317](https://github.com/kravchenski/switchyard/commit/76c83176e04d280191c60a009f82fdc36b230fb7))
* **accounts:** recover vault secrets and preserve keys across desktop updates ([76ec7d7](https://github.com/kravchenski/switchyard/commit/76ec7d7ddf810e526030fcfb937870d519a560ec))


### Chores

* **aur:** update switchyard-bin to 2.21.0 ([2fb4dbb](https://github.com/kravchenski/switchyard/commit/2fb4dbb7ee36d4dc5c97543cf9490235b843ecfb))

## [2.21.0](https://github.com/kravchenski/switchyard/compare/v2.20.0...v2.21.0) (2026-10-13)


### Features

* **desktop:** show a locked keyring instead of a missing secret ([e65bddf](https://github.com/kravchenski/switchyard/commit/e65bddfe003637af263c1322eeacdad8dd084413))


### Bug Fixes

* **accounts:** keep a durable ACCOUNTS_SECRET and never replace a locked vault ([f1e4678](https://github.com/kravchenski/switchyard/commit/f1e46788803b0d946ae4d72792f3991d67aec4cf))
* **accounts:** keep a durable ACCOUNTS_SECRET and never replace a locked vault ([6a317ff](https://github.com/kravchenski/switchyard/commit/6a317ff0fc499b8698c7fb70e89673852e1e628b))
* **accounts:** keep ACCOUNTS_SECRET outside the data directory and add secret --show ([77bde27](https://github.com/kravchenski/switchyard/commit/77bde277e7c26ae53a2c0537892306c2f9d9ce49))
* **accounts:** stop losing saved keys when the system keyring locks ([83ad564](https://github.com/kravchenski/switchyard/commit/83ad564c2ae87f6e208ee1c6fe84f8986fe11a62))


### Chores

* **aur:** update switchyard-bin to 2.20.0 ([b6b8e95](https://github.com/kravchenski/switchyard/commit/b6b8e95bdc0860121a4558ac4a0bb9fad0ae9db5))

## [2.20.0](https://github.com/kravchenski/switchyard/compare/v2.19.0...v2.20.0) (2026-10-12)


### Features

* **accounts:** paste a sign-in token for every web chat from the desktop app ([d0056ee](https://github.com/kravchenski/switchyard/commit/d0056eedc36e32a7a1b233a57fe687903ec1dcdc))
* **accounts:** paste a sign-in token for every web chat from the desktop app ([09d935e](https://github.com/kravchenski/switchyard/commit/09d935e9f4f89974def820f5f153f5740a680692))


### Bug Fixes

* **providers:** report an HTML error page by its title instead of its markup ([a130b74](https://github.com/kravchenski/switchyard/commit/a130b74d529e5e489a96d9abc097b781b4ec5411))
* **providers:** report an HTML error page by its title instead of its markup ([46209f8](https://github.com/kravchenski/switchyard/commit/46209f86b72cddde8b09be898e90a8a4b1f7133b))
* **providers:** skip leading HTML comments without a backtracking regex ([842742f](https://github.com/kravchenski/switchyard/commit/842742fbe4c3cee7a085f63c924fd0866355ddec))
* **router:** cool down only the API model that answered a server error ([65d7280](https://github.com/kravchenski/switchyard/commit/65d7280cc82019593ba9198555305c765a4c6065))
* **router:** cool down only the API model that answered a server error ([9c920f5](https://github.com/kravchenski/switchyard/commit/9c920f5ad1ca6532b9e8053134d99b14a0dd8703))


### Chores

* **aur:** update switchyard-bin to 2.19.0 ([7043f2c](https://github.com/kravchenski/switchyard/commit/7043f2c597766e5d686f202a3faeb5d21b13acc0))

## [2.19.0](https://github.com/kravchenski/switchyard/compare/v2.18.0...v2.19.0) (2026-10-12)


### Features

* **models:** check every model at once and hide the ones that do not answer ([ad4e82e](https://github.com/kravchenski/switchyard/commit/ad4e82e4708bcf7303a3bb70b2927ef51338a69e))
* **models:** check every model at once and hide the ones that do not answer ([cbc0806](https://github.com/kravchenski/switchyard/commit/cbc08068db22713680c5f229166f964922c81ccc))


### Bug Fixes

* **accounts:** save a second API key without a label as default-2 and reject a key saved twice ([a965785](https://github.com/kravchenski/switchyard/commit/a965785ff8d5da612acf6644a5e1420e2f0a0a60))


### Chores

* **aur:** update switchyard-bin to 2.18.0 ([4c15ffb](https://github.com/kravchenski/switchyard/commit/4c15ffbe82e36cfcc37814459862810ee0601990))

## [2.18.0](https://github.com/kravchenski/switchyard/compare/v2.17.0...v2.18.0) (2026-10-11)


### Features

* **agents:** register browser tools with --browser-tools in setup:agents ([7f0f702](https://github.com/kravchenski/switchyard/commit/7f0f7024b6981ec2c90370449e60fdcc68d2df44))
* **router:** send prompts over LONG_PROMPT_CHARS to a web chat that reads them quickly ([809c296](https://github.com/kravchenski/switchyard/commit/809c29655fe73df47f70760bc257c7294d9c19a1))
* **router:** send prompts over LONG_PROMPT_CHARS to a web chat that reads them quickly ([3f4327b](https://github.com/kravchenski/switchyard/commit/3f4327b30e69b42e66bea051a55a0cf1002eeb30))
* **web-chat:** send a long first prompt to Qwen in parts and give the router time for them ([4ad2b62](https://github.com/kravchenski/switchyard/commit/4ad2b62eb1e1ccbcfaec617cc692678f55b8f11e))
* **web-chat:** send a long first prompt to Qwen in parts and give the router time for them ([7280829](https://github.com/kravchenski/switchyard/commit/7280829af5e1392e2af4ae31cc3fcd5e74ce9a8b))


### Bug Fixes

* **agents:** keep Codex top-level settings out of user tables ([20a52e7](https://github.com/kravchenski/switchyard/commit/20a52e7dc0cc97efdccbf4a814d71736e5807241))
* **agents:** keep Codex top-level settings out of user tables ([32175b3](https://github.com/kravchenski/switchyard/commit/32175b32ef4b309096b4d6712df72ee7603ed7d6))
* **agents:** list only auto and the web chats in agent configs unless --all-models ([6b46509](https://github.com/kravchenski/switchyard/commit/6b46509e749eba753a5921dca1e0cfc24a18a355))
* **browser:** drop a web chat thread that failed so a retry opens a fresh chat ([d6c18d8](https://github.com/kravchenski/switchyard/commit/d6c18d8c66cb4cd7b8e4239e52ed70b6f59d2042))
* **router:** fall back from vision models to the text chains without images ([6d6d166](https://github.com/kravchenski/switchyard/commit/6d6d1663d0773d62fa0335fb6f1aed269cab77e5))


### Performance

* **web-chat:** wait two seconds after the previous answer instead of ten after each message ([4fe157c](https://github.com/kravchenski/switchyard/commit/4fe157c8d35ed0a2e1f9d2aac46041f39c027915))
* **web-chat:** wait two seconds after the previous answer instead of ten after each message ([1559141](https://github.com/kravchenski/switchyard/commit/1559141f7d4987b0a6cef26589cc3753ad32850b))


### Chores

* **aur:** update switchyard-bin to 2.17.0 ([eb19af1](https://github.com/kravchenski/switchyard/commit/eb19af1f196fb5db178f4a4d2c6129ae768199f4))

## [2.17.0](https://github.com/kravchenski/switchyard/compare/v2.16.5...v2.17.0) (2026-10-11)


### Features

* **browser:** serve Switchyard extension tools over MCP ([1fd193e](https://github.com/kravchenski/switchyard/commit/1fd193e30c28669a56fc840060ecb0ca7f57f116))
* **gateway:** allow the Switchyard browser extension without an API key ([02103f5](https://github.com/kravchenski/switchyard/commit/02103f539a3ecf890c10cb80c5c61955891d4e2c))
* **gateway:** allow the Switchyard browser extension without an API key ([d15301f](https://github.com/kravchenski/switchyard/commit/d15301f76be9f1f0c35a8563679cda450f565c6f))


### Chores

* **aur:** update switchyard-bin to 2.16.5 ([cc7d9f3](https://github.com/kravchenski/switchyard/commit/cc7d9f32763645707d04cb275c4f83f112d8bc92))

## [2.16.5](https://github.com/kravchenski/switchyard/compare/v2.16.4...v2.16.5) (2026-10-11)


### Bug Fixes

* **agents:** keep named tool groups when the client prefixes tool names ([5b6a922](https://github.com/kravchenski/switchyard/commit/5b6a922bd0fd57d8efcd95653cd4c506fbecf95d))
* **agents:** keep named tool groups when the client prefixes tool names ([67ba7cd](https://github.com/kravchenski/switchyard/commit/67ba7cd36bb46dcc32091ffdabd6b0bc66ada663))
* **browser:** stop losing the answer stream behind a pre-check response ([2724c58](https://github.com/kravchenski/switchyard/commit/2724c588f23c449d0811fc2abd03f404e93536ef))
* **browser:** stop losing the answer stream behind a pre-check response ([0f29e7b](https://github.com/kravchenski/switchyard/commit/0f29e7bb26061b68054600daea63927197ef2e46))


### Chores

* **aur:** update switchyard-bin to 2.16.4 ([b5a62cf](https://github.com/kravchenski/switchyard/commit/b5a62cfbd66c619c7839744f47c0fb1bf9cecc49))

## [2.16.4](https://github.com/kravchenski/switchyard/compare/v2.16.3...v2.16.4) (2026-10-11)


### Bug Fixes

* **agents:** keep every tool of an MCP server the user names in the request ([f116bb8](https://github.com/kravchenski/switchyard/commit/f116bb8ca0a72715bc68680b95d8e91532dac774))
* **agents:** keep every tool of an MCP server the user names in the request ([96e8f9c](https://github.com/kravchenski/switchyard/commit/96e8f9c0aaf002645f5df67bd8deb23be8c74441))
* **web-chat:** read one response stream at a time so parallel streams never mix ([26e469b](https://github.com/kravchenski/switchyard/commit/26e469b16b37b077b185636e6d5f8ceb74cb73f3))
* **web-chat:** read one response stream at a time so parallel streams never mix ([a3a2cef](https://github.com/kravchenski/switchyard/commit/a3a2ceffa94099e66ce605c2e8226f26f1f4a018))


### Performance

* **web-chat:** paste prompts longer than 300 characters instead of typing them ([f7f6cb5](https://github.com/kravchenski/switchyard/commit/f7f6cb5c4793c41f3970d7fdc2373ab22a33f736))
* **web-chat:** paste prompts longer than 300 characters instead of typing them ([72a82ce](https://github.com/kravchenski/switchyard/commit/72a82ce8fd2480a2c397975cd91ff9ad90cb35a5))


### Chores

* **aur:** update switchyard-bin to 2.16.3 ([fba002e](https://github.com/kravchenski/switchyard/commit/fba002ef192f25f1d757fa69bb53aa6ac0cb4bd5))

## [2.16.3](https://github.com/kravchenski/switchyard/compare/v2.16.2...v2.16.3) (2026-10-11)


### Bug Fixes

* **web-chat:** stop resending the whole history into an open chat when the system prompt changes ([50459a4](https://github.com/kravchenski/switchyard/commit/50459a4e8c65f8f594dfdc72db0f94405bdabad0))
* **web-chat:** stop resending the whole history into an open chat when the system prompt changes ([3750ded](https://github.com/kravchenski/switchyard/commit/3750dedde97586fb22267130243e9900a3ac2033))


### Chores

* **aur:** update switchyard-bin to 2.16.2 ([fb2e99f](https://github.com/kravchenski/switchyard/commit/fb2e99f4ae63c0bab7f0dd46c4d220bf081927b4))

## [2.16.2](https://github.com/kravchenski/switchyard/compare/v2.16.1...v2.16.2) (2026-10-11)


### Bug Fixes

* **tools:** keep json fences around tool calls out of replies and retry cut-off calls ([6dfd1d1](https://github.com/kravchenski/switchyard/commit/6dfd1d15f498d5f062582aa173133ed607fb70be))
* **tools:** retry empty DeepSeek DSML call blocks instead of passing them on ([b26538f](https://github.com/kravchenski/switchyard/commit/b26538f4a94f9d23a169f0e3a0f9df21e324b0b5))


### Chores

* **aur:** update switchyard-bin to 2.16.1 ([33b9186](https://github.com/kravchenski/switchyard/commit/33b91860aa944815bb3cfc0f0af8f02eb8826258))

## [2.16.1](https://github.com/kravchenski/switchyard/compare/v2.16.0...v2.16.1) (2026-10-11)


### Bug Fixes

* **tools:** keep json fences around tool calls out of replies and retry cut-off calls 2 ([240b11c](https://github.com/kravchenski/switchyard/commit/240b11c47a3f776756ff5e2712396baeb3a85fb9))
* **tools:** keep json fences around tool calls out of replies and retry cut-off calls 3 ([fdce501](https://github.com/kravchenski/switchyard/commit/fdce501f0149dc64a80d89c2f567a614f53912fe))
* **tools:** read bold Tool calls headers and retry headers without a call ([1235f4e](https://github.com/kravchenski/switchyard/commit/1235f4e9de5c1855d2c7d2ac74f4964561df121f))
* **tools:** recover edit calls whose code breaks the JSON quoting ([923320a](https://github.com/kravchenski/switchyard/commit/923320abf922f5d7b77c447b7943cfe5c65e5473))
* **tools:** run the complete calls of a cut-off tool_calls list and drop swallowed call tails ([ccd69b9](https://github.com/kravchenski/switchyard/commit/ccd69b975e10a136fcafe79f30d47400c1e46fc6))


### Chores

* **aur:** update switchyard-bin to 2.16.0 ([1b9af41](https://github.com/kravchenski/switchyard/commit/1b9af4156d3a68883062c0023ba3b03c9d564f7d))

## [2.16.0](https://github.com/kravchenski/switchyard/compare/v2.15.0...v2.16.0) (2026-10-11)


### Features

* **desktop:** show the app version and offer new releases ([9ca348e](https://github.com/kravchenski/switchyard/commit/9ca348e15b748d31d5ef471770242b2c35ef3da6))
* **desktop:** show the app version and offer new releases ([8775872](https://github.com/kravchenski/switchyard/commit/8775872e45a8ca288eb77f061af0318d8faf01e5))
* **web-chat:** warm web chats up at startup and cool timed out chats down for 2 minutes ([fa22fd4](https://github.com/kravchenski/switchyard/commit/fa22fd493c6f2a93c0b1fac6104f273f6dbc5def))
* **web-chat:** warm web chats up at startup and cool timed out chats down for 2 minutes ([f5e7b21](https://github.com/kravchenski/switchyard/commit/f5e7b21588639fa819caa5edc3488eccf9b2a47b))


### Bug Fixes

* **tools:** keep json fences around tool calls out of replies and retry cut-off calls ([c9ab69d](https://github.com/kravchenski/switchyard/commit/c9ab69d218eb19d49503f12124d303fb09bc7bd2))
* **tools:** keep json fences around tool calls out of replies and retry cut-off calls ([b47376f](https://github.com/kravchenski/switchyard/commit/b47376fea43f7f8a9cc128b6fe126ac2da2b97c5))


### Chores

* **aur:** update switchyard-bin to 2.15.0 ([cd7a20e](https://github.com/kravchenski/switchyard/commit/cd7a20e9c35cab41a88a4866507f755a189dd5b6))

## [2.15.0](https://github.com/kravchenski/switchyard/compare/v2.14.0...v2.15.0) (2026-10-11)


### Features

* add .pem to .gitignore ([62c291b](https://github.com/kravchenski/switchyard/commit/62c291b582cc5a1b6775ab58372b62a9fb8ef2f2))


### Bug Fixes

* **agents:** catch the garbled calls of every web chat, not only Qwen's rejection ([c2f86b6](https://github.com/kravchenski/switchyard/commit/c2f86b6633dfe7329c9a1bdb5496bfe1deb9cb0b))
* **agents:** retry tool calls a web chat swallows instead of passing on its rejection ([b27f857](https://github.com/kravchenski/switchyard/commit/b27f857a68fd490e8b76fa0428b3fd3498f75c96))
* **router:** give web chats a longer first-chunk timeout than API models ([d2c9086](https://github.com/kravchenski/switchyard/commit/d2c9086ede0117ee6f3757c86e4e9b5763623219))
* **tools:** read tool calls in Hermes, Qwen-Coder, Kimi and ReAct formats ([0796a9d](https://github.com/kravchenski/switchyard/commit/0796a9d6691c530eb842ad8a6670b8fa389498c9))
* **tools:** repair named tool call blocks and stop at invented follow-ups ([c241ce5](https://github.com/kravchenski/switchyard/commit/c241ce5bfc68aadc1468f2d4b7dff060831f821a))
* **tools:** turn "Tool calls:" transcripts from web chats into real tool calls ([6e9e868](https://github.com/kravchenski/switchyard/commit/6e9e868d510e807fc9657d41badcda80aa74490c))
* **tools:** turn "Tool calls:" transcripts from web chats into real tool calls ([7fd0455](https://github.com/kravchenski/switchyard/commit/7fd045543d513945ce098e62f45c8d1880547453))


### Chores

* **aur:** update switchyard-bin to 2.14.0 ([0afb3cd](https://github.com/kravchenski/switchyard/commit/0afb3cdf5c624bce4945ebd3c6d5789b427b6d87))

## [2.14.0](https://github.com/kravchenski/switchyard/compare/v2.13.1...v2.14.0) (2026-10-10)


### Features

* **deepseek:** sign DeepSeek in through browser accounts and show it on their cards ([dffa177](https://github.com/kravchenski/switchyard/commit/dffa177fdf19f31fb55274c128d8b65a2d294519))
* **deepseek:** sign DeepSeek in through browser accounts and show it on their cards ([6194b93](https://github.com/kravchenski/switchyard/commit/6194b93342108e93c8f177b3288b2166dce3fea7))


### Bug Fixes

* **desktop:** set the window app id so docks and launchers show the Switchyard icon ([1d88cc2](https://github.com/kravchenski/switchyard/commit/1d88cc2eee19fd5146024a3958b76b3999294171))
* **desktop:** set the window app id so docks and launchers show the Switchyard icon ([3460ca4](https://github.com/kravchenski/switchyard/commit/3460ca44a95d1b8d6425f5498a68fb091d1c0d96))


### Documentation

* explain signing DeepSeek in through a browser account ([f2b7a8e](https://github.com/kravchenski/switchyard/commit/f2b7a8e1b1512c3540425b8c36e7dd848ae9af3c))


### Chores

* **aur:** update switchyard-bin to 2.13.1 ([12a291b](https://github.com/kravchenski/switchyard/commit/12a291bd9d1968721114d089fc1539ce757970fc))

## [2.13.1](https://github.com/kravchenski/switchyard/compare/v2.13.0...v2.13.1) (2026-10-10)


### Bug Fixes

* **aur:** keep the in-repo PKGBUILD on the latest release so paru can install it ([c914f4f](https://github.com/kravchenski/switchyard/commit/c914f4fe8883880c662100b20fd2c1c242d11192))
* **aur:** point the PKGBUILD at the 2.13.0 release ([e5a782f](https://github.com/kravchenski/switchyard/commit/e5a782f207cd4135cae6bf57445765e6615a9e88))
* **desktop:** embed playwright's package.json so the compiled gateway starts on other machines ([ebb6847](https://github.com/kravchenski/switchyard/commit/ebb6847a4ddc924ffc3c999f3297557835cef724))
* **desktop:** embed playwright's package.json so the compiled gateway starts outside CI ([33d7303](https://github.com/kravchenski/switchyard/commit/33d73032b6ae68c7328550a44b63c1e329bc178c))


### Documentation

* **aur:** install with paru from this repository ([4cf758f](https://github.com/kravchenski/switchyard/commit/4cf758fa603cba5bb3e40c08889870dbfde898c0))


### CI

* **desktop:** compile sidecars with the shared script and run them without node_modules ([245c54f](https://github.com/kravchenski/switchyard/commit/245c54f6b80f390d735eb020027eec6d31c44411))
* **release:** commit the filled PKGBUILD to main after every release ([022b78c](https://github.com/kravchenski/switchyard/commit/022b78c77a05e46b39f77e9abaea4a052b5ddfc0))

## [2.13.0](https://github.com/kravchenski/switchyard/compare/v2.12.0...v2.13.0) (2026-10-10)


### Features

* **desktop:** package an AppImage, a tarball and an Arch package on Linux ([e201768](https://github.com/kravchenski/switchyard/commit/e2017684d57b0ffa2f7383e3ce2b6eda6b5c8a7b))
* **packaging:** add a switchyard-bin PKGBUILD for Arch and CachyOS ([820843a](https://github.com/kravchenski/switchyard/commit/820843a69d81cd1554c289a491c6dd00cb4482d7))
* **packaging:** ship AppImage, Arch, arm64 Linux packages and SHA256SUMS ([2ad24fd](https://github.com/kravchenski/switchyard/commit/2ad24fd7b4e2c95513edb0576af17476e4479542))


### Documentation

* list the installers for each system and how to publish to the AUR ([c8e9579](https://github.com/kravchenski/switchyard/commit/c8e95797d37e0e883ce9bf8e8380243b03d90c2e))


### CI

* **desktop:** build Linux arm64, AppImage and Arch packages and publish SHA256SUMS ([8c8435c](https://github.com/kravchenski/switchyard/commit/8c8435cfd784649b6be94b8432f8216d432a2cdc))

## [2.12.0](https://github.com/kravchenski/switchyard/compare/v2.11.0...v2.12.0) (2026-10-10)


### Features

* **setup:** make OpenCode ask before commands and URL fetches unless --allow-commands is passed ([21b0319](https://github.com/kravchenski/switchyard/commit/21b0319f0d07a2cd8ef4caa6756fd261912c7abd))


### Bug Fixes

* **agents:** stop inventing shell calls and compare the DeepSeek key in constant time ([c6bdc17](https://github.com/kravchenski/switchyard/commit/c6bdc17ccb5b19b357471fc0f3e03ba0befbd55b))
* **deepseek:** answer only local pages when no API key is set ([99d9f16](https://github.com/kravchenski/switchyard/commit/99d9f168236afa136f8a1065e2f78b5dae36c053))
* **gateway:** listen on localhost and refuse foreign hosts and origins without an API key ([122ecc2](https://github.com/kravchenski/switchyard/commit/122ecc231710bc6d482b7e3ebc2f610cd9065b97))
* **vision:** check the image host address at connect time to stop DNS rebinding ([ebc9a1c](https://github.com/kravchenski/switchyard/commit/ebc9a1c0f59d7f1a9fc78d38c8e43896e0010d0a))
* **vision:** refuse image downloads from private addresses and cap their size ([3d95323](https://github.com/kravchenski/switchyard/commit/3d9532309a1f09ef8865a2ca4a75168957d50f8a))
* **vision:** treat NAT64 and 6to4 addresses as private and drop redirect bodies ([78c053e](https://github.com/kravchenski/switchyard/commit/78c053ea4d48696482149b69fda275d52e09522a))
* **web:** escape model output and repair the page script ([3326418](https://github.com/kravchenski/switchyard/commit/332641831cc8f8315a710758419a845d940cc339))
* **web:** refuse API calls from other sites and send the gateway key ([0c0c7e5](https://github.com/kravchenski/switchyard/commit/0c0c7e5e8eb5e146e415878d1671cc360f8ef94c))


### Documentation

* explain command approval for agents that use web chats ([136e8be](https://github.com/kravchenski/switchyard/commit/136e8be71d5ed17f5bdc489b4f31ec658ef6073c))
* **openwebui:** explain the key needed to reach the gateway from Docker ([3573222](https://github.com/kravchenski/switchyard/commit/357322207192f717cfdd45bbf444343ac3c55038))

## [2.11.0](https://github.com/kravchenski/switchyard/compare/v2.10.0...v2.11.0) (2026-10-10)


### Features

* **decisions:** answer jevgrep and fast-jev-compaction at /v1/systemone ([7939841](https://github.com/kravchenski/switchyard/commit/7939841594ee77f475538a6b2f4f1aa9acb368ce))
* **decisions:** answer jevgrep and fast-jev-compaction at /v1/systemone ([d8731f6](https://github.com/kravchenski/switchyard/commit/d8731f6b4b494db4c5ad29af5741a9e94a2d13c5))
* **desktop:** show how a request was routed when you click it ([2519741](https://github.com/kravchenski/switchyard/commit/251974163273b6f58664fef80ab667250beb536a))
* **desktop:** show how a request was routed when you click it ([1157a33](https://github.com/kravchenski/switchyard/commit/1157a33bb7c6e1308bb1d0f0be9ce8135cfbac89))
* **desktop:** warn when a web chat in auto is signed out ([e9fff0d](https://github.com/kravchenski/switchyard/commit/e9fff0dcb3286f3488d68f523ae9cca9caddba9c))
* **desktop:** warn when a web chat in auto is signed out ([cd1b4b4](https://github.com/kravchenski/switchyard/commit/cd1b4b4a4d2954b042d2325c2d9d4294d07e47e5))


### Chores

* **desktop:** build the app and its installer with one command ([d9856a5](https://github.com/kravchenski/switchyard/commit/d9856a518567abd99f8b912694100c7e1fdba019))
* **desktop:** build the app and its installer with one command ([85c2c20](https://github.com/kravchenski/switchyard/commit/85c2c20161d077b0c2228123197d807a0551fbff))

## [2.10.0](https://github.com/kravchenski/switchyard/compare/v2.9.0...v2.10.0) (2026-10-10)


### Features

* **router:** pick the model each web chat uses in auto ([bd9d5ff](https://github.com/kravchenski/switchyard/commit/bd9d5ff15a2abced989bd482700bed31920d06d9))
* **router:** route auto, agent and vision by what the request carries and send images to Qwen first ([eac7026](https://github.com/kravchenski/switchyard/commit/eac702650d95bca887476ec9e4be35c50267000a))
* **router:** route every virtual model by request content and send images to Qwen first ([14aad2b](https://github.com/kravchenski/switchyard/commit/14aad2bb97906ae27645775627965bcbef8ffb5a))


### Documentation

* describe the single auto model that routes by request content ([bd39fb2](https://github.com/kravchenski/switchyard/commit/bd39fb20259cbc0f284637041c00cf4e0294fd98))
* refresh the README with a new logo, demo, app tour and screenshots ([33490d2](https://github.com/kravchenski/switchyard/commit/33490d2349051b6ef820ab9355380ea5f714f5cb))
* refresh the README with a new logo, demo, app tour and screenshots ([25dace9](https://github.com/kravchenski/switchyard/commit/25dace931b3b1914c127907d8d0ad15938427f9e))
* show the README screenshots in an HTML table ([0dbcbef](https://github.com/kravchenski/switchyard/commit/0dbcbef244aaf1caf968d253e8977c08bda129da))
* use plain captions under the README demos ([9ead25b](https://github.com/kravchenski/switchyard/commit/9ead25b47e13f46a5d7715a8af2b26c7db148077))


### Chores

* rename the package to switchyard ([b724d03](https://github.com/kravchenski/switchyard/commit/b724d038351d0165ae1dab592beaaf5d651cec99))
* rename the package to switchyard ([e38c2db](https://github.com/kravchenski/switchyard/commit/e38c2db443e90f927ff7c8ee122407a71ebb7565))

## [2.9.0](https://github.com/kravchenski/switchyard/compare/v2.8.0...v2.9.0) (2026-10-10)


### Features

* **desktop:** refresh the app design ([d45d2c5](https://github.com/kravchenski/switchyard/commit/d45d2c5e8caa6016040e792ddc7b2bc3e57cd6e8))
* **providers:** add custom OpenAI-compatible providers from the CLI and the desktop app ([8c123a4](https://github.com/kravchenski/switchyard/commit/8c123a4de6ac0b2bbc998571a321e453a744cf4e))
* **router:** replace auto focus and modes with a web chat order ([6f31224](https://github.com/kravchenski/switchyard/commit/6f3122402278806ced21bbfe4e80979ce0ba381f))


### Bug Fixes

* **desktop:** save the app icons as 8-bit PNGs for the installers ([1172bbf](https://github.com/kravchenski/switchyard/commit/1172bbf128969d0ba09c07142bca0d47f949e26b))
* **tools:** recover bash calls with unescaped quotes and wrapper junk ([b7260bf](https://github.com/kravchenski/switchyard/commit/b7260bf69b94d943d6993c77bf53cfebbc189583))


### Performance

* **desktop:** build dependencies optimized and rename the bundle id to switchyard ([d659a44](https://github.com/kravchenski/switchyard/commit/d659a4480517d997ef575df6306e3b869cfc73ef))


### Chores

* remove dead code and unexport file-local helpers ([0ec749e](https://github.com/kravchenski/switchyard/commit/0ec749e5de76f7da490eb0f6f1654dc17cc08629))

## [2.8.0](https://github.com/kravchenski/switchyard/compare/v2.7.0...v2.8.0) (2026-10-10)


### Features

* **agents:** enable rtk shell rewriting by default ([e824968](https://github.com/kravchenski/switchyard/commit/e824968872724832612f029309d5e717b5700359))
* **gateway:** stream tool-enabled responses live with hold-back ([f4c435d](https://github.com/kravchenski/switchyard/commit/f4c435d1a15def1088730cbc805685b3c0de928d))
* **gateway:** web-first routing, live streaming and rtk by default ([1f2d043](https://github.com/kravchenski/switchyard/commit/1f2d04352f0e59383aaff10043dc84e1ec0459f4))
* **router:** try web chats first and keep API models as fallback ([4b52afb](https://github.com/kravchenski/switchyard/commit/4b52afbb849293b216b473df849a8b4820085bb8))
* **setup:** point claude at gateway and mark vision models for pi ([9c0d526](https://github.com/kravchenski/switchyard/commit/9c0d5264fa8518de128f564da68e73853909eb5c))
* **setup:** point claude at gateway and mark vision models for pi ([9f1ba5f](https://github.com/kravchenski/switchyard/commit/9f1ba5fed791e0eb73de31bb8254a33038defe35))


### Bug Fixes

* **agents:** run piped shell commands through rtk ([43caa30](https://github.com/kravchenski/switchyard/commit/43caa30963e75fbc2e87965ac60d30bef0640565))
* **gateway:** parse transcript-style tool calls from web chats ([3f97a5f](https://github.com/kravchenski/switchyard/commit/3f97a5fe0f419c055d999a0070a513ab84729d72))
* **prompt:** keep web chats concise and block install commands ([f34e22b](https://github.com/kravchenski/switchyard/commit/f34e22b4808e9fd2eb40505a0bc4481c8f8ba080))

## [2.7.0](https://github.com/kravchenski/switchyard/compare/v2.6.0...v2.7.0) (2026-10-09)


### Features

* **accounts:** sign Qwen, GLM and Kimi in with a token from your own browser ([868f5aa](https://github.com/kravchenski/switchyard/commit/868f5aae8c515cd006872e2d746ab58431c553c9))
* **accounts:** sign Qwen, GLM and Kimi in with a token from your own browser ([95dba87](https://github.com/kravchenski/switchyard/commit/95dba87b9335209b6f23e0ac284fe50869a97693))
* **browser:** mask automation signals in web chat sessions ([cf998dc](https://github.com/kravchenski/switchyard/commit/cf998dc18f8ba05b910d8a27e10483dcb6a22570))
* **deepseek:** route api traffic through the browser bridge ([1810463](https://github.com/kravchenski/switchyard/commit/18104632db90995e0ce8f55964bd8e7f3071a24a))
* **deepseek:** route API traffic through the browser bridge ([b01024f](https://github.com/kravchenski/switchyard/commit/b01024f2eed06b2d8a13152ca653b663b45f626d))
* **gateway:** drop role prefixes and image markers from web prompts ([99f4cff](https://github.com/kravchenski/switchyard/commit/99f4cffabdf475fa25c8be7970f626b90ab94fa5))
* **web-chat:** plain user prompts and masked automation signals ([db714ec](https://github.com/kravchenski/switchyard/commit/db714ec55e284ee4b2b7d09bbad6034c8510290f))


### Bug Fixes

* **ci:** build the desktop sidecars after the Rust cache is restored ([4e9d35c](https://github.com/kravchenski/switchyard/commit/4e9d35c877fb4e2ce96e15c52fb101beb97665c0))
* **platform:** detect the browser version without blocking the event loop ([c0c1ddd](https://github.com/kravchenski/switchyard/commit/c0c1ddd1162ef243b4a0cf07262e3cbc6bc16bfb))


### Chores

* **desktop:** name the installers and the app Switchyard ([f7b23ae](https://github.com/kravchenski/switchyard/commit/f7b23aebcc2338ecff2c7c4657a30e4e9c945fc8))
* **desktop:** name the installers and the app Switchyard ([7df8966](https://github.com/kravchenski/switchyard/commit/7df896623a909c39019ff6bc4cfc69ea967a4627))

## [2.6.0](https://github.com/kravchenski/switchyard/compare/v2.5.0...v2.6.0) (2026-10-07)


### Features

* **deepseek:** add an account from a browser token with auth:deepseek --token ([1aeba25](https://github.com/kravchenski/switchyard/commit/1aeba2584681347cdc9cf13dd09cf58de56a45a3))
* **deepseek:** add an account from a browser token with auth:deepseek --token ([d3e923d](https://github.com/kravchenski/switchyard/commit/d3e923d60fa5418fe36b618d0a7abbd13b888df4))
* **deepseek:** move the DeepSeek service into providers and describe it with OpenAPI ([877559f](https://github.com/kravchenski/switchyard/commit/877559f00912728c24dbee3de325dcd0af6e72e7))
* **deepseek:** move the DeepSeek service into providers and describe it with OpenAPI ([1f938a4](https://github.com/kravchenski/switchyard/commit/1f938a48bb1f3612f18365c6fbfc79f15f7aae98))
* **web-chat:** one chat per account, paced messages and no web chats in races ([a659c8a](https://github.com/kravchenski/switchyard/commit/a659c8aeb2369542b19c288087b994620309a522))
* **web-chat:** one chat per account, paced messages and no web chats in races ([71153dc](https://github.com/kravchenski/switchyard/commit/71153dc00935cc641f7352d8708e5df365a9f5fe))


### Bug Fixes

* **router:** keep a conversation on its pinned route and fall through after a failed race ([d03cf67](https://github.com/kravchenski/switchyard/commit/d03cf67be6656bba89c9262e5a33d865d229eada))
* **router:** keep a conversation on its pinned route and fall through after a failed race ([a9141f4](https://github.com/kravchenski/switchyard/commit/a9141f4e0b6159dfa99ff9742b0a978d32e49f9c))
* **web-chat:** resend a prompt the site ignored and wait for every GLM image upload ([98a0b12](https://github.com/kravchenski/switchyard/commit/98a0b128a348bb3eb01581ba7309f060182ee24a))
* **web-chat:** resend a prompt the site ignored and wait for every GLM image upload ([4899c56](https://github.com/kravchenski/switchyard/commit/4899c5611ed84f955dedd9d91d3f83cbf2891067))

## [2.5.0](https://github.com/kravchenski/switchyard/compare/v2.4.1...v2.5.0) (2026-10-07)


### Features

* **router:** add vision and agent models next to auto ([40c3ffa](https://github.com/kravchenski/switchyard/commit/40c3ffab6433965a175e8ce7156177e4acc200c6))
* **router:** add vision and agent models next to auto ([f4b0ec1](https://github.com/kravchenski/switchyard/commit/f4b0ec123e5b81f5aa74d932fa0b4ec41cf6932f))
* **router:** add vision and agent models next to auto ([6c003c5](https://github.com/kravchenski/switchyard/commit/6c003c573b7b601f9a8309a58e61d79dd956fd71))


### Bug Fixes

* **deepseek:** recreate an expired chat session instead of returning an empty answer ([647eefe](https://github.com/kravchenski/switchyard/commit/647eefeadbeba426bb4932b0f4c9cab63b9a94b9))
* **deepseek:** recreate an expired chat session instead of returning an empty answer ([a0a2e1a](https://github.com/kravchenski/switchyard/commit/a0a2e1a34cdd2358868a7b63dbfb8f62d0fe3033))
* **router:** send auto requests with tools to the agent chain ([08c9fe2](https://github.com/kravchenski/switchyard/commit/08c9fe2e8c850307cec84f1958c8a8cea4f0dcf6))

## [2.4.1](https://github.com/kravchenski/switchyard/compare/v2.4.0...v2.4.1) (2026-10-03)


### Bug Fixes

* **web-chat:** reject models the site does not offer instead of a silent fallback ([68eef57](https://github.com/kravchenski/switchyard/commit/68eef57cdef4a3b1dfb39b3ad7b452f8adc51532))
* **web-chat:** reject models the site does not offer instead of a silent fallback ([937b766](https://github.com/kravchenski/switchyard/commit/937b7663eea29a3b1fbc30d27208d9de13f23ec3))


### Documentation

* **readme:** add a terminal demo and desktop app screenshots ([a87b916](https://github.com/kravchenski/switchyard/commit/a87b916ae957e8e2cc4b9537f0c9d9c1c991238f))
* **readme:** present the project as Switchyard with a demo and screenshots ([144b464](https://github.com/kravchenski/switchyard/commit/144b464f7d460f62fec9e4ae8a46d5c9a026084a))
* **readme:** present the project as Switchyard with its current features ([1a551a7](https://github.com/kravchenski/switchyard/commit/1a551a7c5460c771ab1716e267814dea04108aaf))

## [2.4.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v2.3.1...v2.4.0) (2026-10-03)


### Features

* **deepseek:** send images to DeepSeek through its file upload ([3a679a0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3a679a014218c0ef04fe0fce244a88702bbc9e17))
* **deepseek:** send images to DeepSeek through its file upload ([d94df02](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d94df02806facae680b8b103afc55ea91767b698))
* **keys:** take several keys per provider from .env and saved keys and rotate on limits ([2a3c8ca](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2a3c8cac9a62b37725b16503172014ae62b1e267))

## [2.3.1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v2.3.0...v2.3.1) (2026-10-03)


### Tests

* **router:** widen the timing margins in the race decision test ([4a2b4bb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4a2b4bbaf7ab41e381a3af2d089ba0bbd2e04d64))
* **router:** widen the timing margins in the race decision test ([1dde494](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1dde494fa6b183b8d09dcdadc21dfba2cae80639))

## [2.3.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v2.2.0...v2.3.0) (2026-10-01)


### Features

* **browser:** keep one page per chat conversation ([94e1cbb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/94e1cbba81cce4809fa232fbf94d231d0543a291))
* **browser:** mask automation fingerprints on chat pages ([a5e0657](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a5e065746f604408acadd786cffbb0a9377d897f))
* **browser:** reuse chat pages, auto-solve captchas and add image support ([12d60e0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/12d60e0a8fb436502fd12ced3df0d154e69df0a5))
* **captcha:** auto-solve captchas while opening a chat page ([4f49f8b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4f49f8bc246bc2ebbe1225d388cb9fe9095fbd60))
* **captcha:** decode challenge images into raw pixels ([9297d10](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9297d10bc2790cb3bd45ea6bae0947fcb4d35a20))
* **captcha:** drag the pointer along a human-like trajectory ([1818ee9](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1818ee9840c613ab5cca24e532afd615b47044b4))
* **captcha:** locate the slider gap in a challenge image ([e67794c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e67794cee343745b3be13d64957d8d810a65331e))
* **captcha:** solve the hCaptcha checkbox and the slider puzzle ([a61c0c0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a61c0c0f3e433df8976714b5f6573ffbf932a253))
* **prompt:** collect image urls and mark image parts in prompts ([fb07806](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fb0780667a9c1da41fbaad2b0fd44e9b430b5e6f))
* **unified:** give browser chats the configured first chunk timeout ([8f79e59](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8f79e595060364abd2590074bdff13fa1991ece3))
* **vision:** send image parts to vision-capable web chats ([544ad94](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/544ad94f2ba792dbfb650ba8b9df2b07a379080e))
* **vision:** turn image urls into files for upload ([ab0279b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ab0279bb22097a53ccd3a655e1427667441fd22a))
* **vision:** upload images through each site's own attach flow ([ed1277f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ed1277fecfeb048aec39234e7c31554507c6e0ff))


### Bug Fixes

* **deps:** bump hono to 4.13.7 to patch the JSX XSS advisory ([0112946](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0112946256a74271e885150f96dee193d61e5f6b))
* **router:** retry a direct route once on a transient unavailable error ([46886b1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/46886b10b491511c83ff7d5c252b48778254d7bf))


### Tests

* **captcha:** run the solvers against a real browser ([3677f06](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3677f06891792cf29da6ffeb2ba4412e4df5128f))

## [2.2.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v2.1.0...v2.2.0) (2026-09-30)


### Features

* **agents:** keep only the tools a coding agent request needs ([862383b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/862383b340693679cbb889e59b4d711d89251e4f))
* **agents:** keep only the tools a coding agent request needs ([affcc78](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/affcc78dca91e5866fab537a3e8599bcc402e4bd))
* **agents:** pass tools natively to API providers ([8d9f0aa](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8d9f0aaae7f1107b2d8e2385b90535e0e07ee696))
* **agents:** pass tools natively to API providers and route agent requests to them ([4f554f7](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4f554f7b4ffb00fd966a783c8a6863409511aacb))
* **agents:** run coding agents' shell commands through rtk ([9f14514](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9f145142b87a40306c3062a1a826ec0417e67b6e))
* **agents:** trim tool output in coding agent requests ([b699f66](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b699f66841a566073ad827a982b09d6387857497))
* **agents:** trim tool output in coding agent requests ([a41574e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a41574ea4ab2868456e54c3f33cb12c435fc44cb))
* **router:** send agent requests on auto to strong models with native tool calling first ([97cd5f6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/97cd5f66a509569c6275d9a24b008a99f4297b53))


### Bug Fixes

* **agents:** follow rtk rewrite exit codes and scrub RTK_REWRITE_HOST ([1d71378](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1d71378f57b58ed66fdf239b2fb6eedbf504f790))
* **agents:** keep rtk out of the history the model sees and collapse similar output lines ([b2f7c69](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b2f7c691022aef3dd0b668e05129059685aedc0f))
* **agents:** keep the model's answer after a tool result instead of forcing ls ([fff8cee](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fff8cee0b7854a274e2820e4d99057b1637fb3c3))
* **agents:** nudge replies that end by announcing the next action ([b643ec5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b643ec5dc905ca121b628c5e9fdbb3d81c672ee4))
* **agents:** read DeepSeek DSML and broken JSON tool calls and nudge replies that only announce an action ([9d78884](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9d78884d3f0fcfb47fb4e455c6d7dcaa4be61a21))
* **agents:** retry an empty agent reply with a nudge ([9df2bf9](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9df2bf9537b45adb335c0f0f96bcbfae1d81ff15))
* **kimi:** report errors that arrive after the done event ([bbffe20](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bbffe20a6cd043054e4df131a2d08d9b3f56e56d))


### Tests

* **agents:** check rtk exit codes without running a shell script ([3a77fb2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3a77fb2f735abc18f15e6331c1dd76903a0801f7))

## [2.1.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v2.0.1...v2.1.0) (2026-09-30)


### Features

* **arena:** add the arena.ai web chat as arena-chat ([ad4409a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ad4409a85f581c5358e7d893c77f60d963921ead))
* **cloudflare:** add Cloudflare Workers AI with an Account ID field ([437e005](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/437e00538979f39fbab63b6edf49ae47b1765500))
* **decisions:** log how long each routing decision took and why it failed ([9c92ccd](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9c92ccd4c7970024f044879c87c72cfae6d5a6d3))
* **decisions:** serve a Jev-style decision API and a decide mode for auto ([b5d4883](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b5d48837eb53767866c79ecfc41edd6b555f36a6))
* **images:** generate images through Qwen Chat, Cloudflare Workers AI and Pollinations ([d8571dd](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d8571dda2c160d659f73b3cba3d6c863c193f82f))
* **images:** generate images through Qwen Chat, Cloudflare Workers AI and Pollinations ([e833be0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e833be04982b50f6e2c8870c3ac5ae53b62f2e32))
* **models:** show only the models a provider key can use ([dfdd3b0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dfdd3b036ff4a177584b0bb187b491816dfe4013))
* **models:** show only the models a provider key can use ([38499bc](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/38499bc5153187b1530ae20ee8fae3b1d60b946c))
* **providers:** add GitHub Models, Hugging Face, Zhipu BigModel, Cohere, Aion Labs, OVHcloud and LLM7 ([ba16ace](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ba16ace5cbd8a5e3fc0f9011553e9459366d7cdd))
* **providers:** add xKiro with its free models only, off in auto by default ([2f944f6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2f944f6badc997b7421af76757af5dc87fcede48))
* **providers:** add Z.AI, Ollama Cloud, OpenCode Zen and Kilo Gateway ([5612c51](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5612c51ecff70da35f5095a8269d9e20f9cbf3fa))
* **router:** expose routing decisions at /v1/decisions ([401e531](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/401e5311c5d75a352f64225bf974f5a2b778ba73))
* **router:** record every routing decision ([94ff56b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/94ff56b145098267af15add1413e29ebfcd50926))
* **web-chat:** list and pick the models each web chat offers ([aa845f4](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/aa845f45bbfc6efe3e130577b41162d781b70267))


### Bug Fixes

* **gateway:** list providers in the startup banner from the catalog ([acb504e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/acb504e8f37270e9ec0a57d0892b81dd71e32ddd))

## [2.0.1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v2.0.0...v2.0.1) (2026-09-30)


### Bug Fixes

* **browser:** relaunch a closed chat browser and send Qwen prompts reliably ([65cb38d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/65cb38dd53b2ff7ea54efcb89716d6f7f9bc63c6))
* **models:** reload provider models as soon as an API key is added or removed ([e635bf5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e635bf55335989bbd2cd68af4e05132c5a1396fe))

## [2.0.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.10.0...v2.0.0) (2026-09-28)


### ⚠ BREAKING CHANGES

* **qwen:** qwen* models, QWEN_TOKEN, QWEN_API_BASE_URL, bun run account add qwen and /v1/images/* are removed.

### Features

* **accounts:** sign web chats in with several browser accounts and rotate between them ([deba4d5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/deba4d5e382af5f87ae0549365c99e5cc7ec73c1))
* **desktop:** add a settings page with theme, auto focus and race mode, and reorder the menu ([6dbdf42](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6dbdf42b7a395008ed4a37dbcb1aa185f61f4c87))
* **desktop:** add a settings page with theme, auto focus and race mode, and reorder the menu ([e799ce6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e799ce6440cf198e22905985bf1b5f4c773dd0bc))
* **desktop:** add Get API key buttons that open the provider's key page ([7036c00](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/7036c003ee030a726784ac3f0b345127e22ce2d2))
* **desktop:** drop the hover tooltip from sidebar providers ([3047120](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3047120417a490cd84217e29b1633b26c3ed97fb))
* **desktop:** manage browser accounts and connect them to every web chat ([61161aa](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/61161aac23ba835f647e2235abddbafec8969a91))
* **desktop:** move API keys to their own page ([6895652](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6895652ff5cf2b16686a62e03beb0987b28a9d2f))
* **desktop:** open a settings page for each provider with connection, auto routing and models ([69d747f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/69d747f4478bfe39b1b81d67d15ee5402f2ee25e))
* **desktop:** remove the providers overview page in favour of the sidebar list ([02b9ebb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/02b9ebbca6656fc0957e3d2753f7c525001a29d1))
* **desktop:** show saved accounts on the Accounts page and only keys on the API keys page ([1b5da45](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1b5da451672911c10221b924beb177aa7bbf99ae))
* **desktop:** simplify the providers table to provider, type and status ([9ab721d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9ab721de9ab352e11f82f7b12c9c80efeecc552d))
* **providers:** add OpenRouter, Groq, Gemini, Cerebras, Mistral and SambaNova free API providers ([ff61f03](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ff61f03ac428d568122bab84d1ab977b65155bea))
* **providers:** add OpenRouter, Groq, Gemini, Cerebras, Mistral and SambaNova free API providers ([841b135](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/841b135929f8220b40a016685aaed9591e231567))
* **qwen:** serve qwen-chat through the signed-in Qwen web chat and wait out site challenges ([6e78399](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6e78399e2643b9d4faa3085e6c02b88de6c9cbc9))
* **qwen:** serve qwen-chat through the signed-in Qwen web chat and wait out site challenges ([ce82213](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ce82213ff05245d03d840ab2fd76519388d56a89))
* **router:** tune model=auto for a task focus and race routes in parallel ([25170fd](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/25170fd45517be525c1867dfe87cb78b74368c11))
* **router:** tune model=auto for a task focus and race routes in parallel ([67a4b20](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/67a4b20da398bbcc70d0ad270f78bf1893b99f52))


### Bug Fixes

* **desktop:** keep both account cards inside the window and drop Qwen from the Google hint ([a6ddfdb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a6ddfdb81445206e847dbdf410551d5557a7bc51))
* **providers:** fail on error events inside OpenAI-compatible streams instead of returning an empty answer ([9a7a90a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9a7a90a0c4c8667664953ea5f50b4ab65395fd1a))
* **providers:** fail on error events inside OpenAI-compatible streams instead of returning an empty answer ([ae9e49f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ae9e49ffc0c34e5266013b215677dedb691faa1c))


### Chores

* **qwen:** remove the Qwen API proxy provider, its accounts and the image endpoints ([d2c0740](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d2c0740ad268e6510e80dd72573be631b3d378bd))
* **qwen:** remove the Qwen API proxy provider, its accounts and the image endpoints ([9903cde](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9903cdeec91b5c332b5bd1c3f4d81cf0aa821fb0))

## [1.10.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.9.0...v1.10.0) (2026-09-28)


### Features

* **accounts:** detect web chat sign-in and skip signed-out chats ([a250cc3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a250cc38fdf813ef8795780b9f7e2e71203df167))
* **accounts:** detect web chat sign-in and skip signed-out chats ([ef4a886](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ef4a8861ad3aac3356b66fb108ddc957fbf10474))
* **accounts:** keep ACCOUNTS_SECRET in the system keyring instead of .env ([8f93861](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8f93861d4e6c1884edb12a427aaef55023403191))
* **accounts:** keep ACCOUNTS_SECRET in the system keyring instead of .env ([95d335d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/95d335d76ebc31c1958df8d10921b4faf25f67e3))
* **accounts:** keep all provider credentials in one encrypted registry and save NVIDIA keys there ([05465ce](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/05465ce5edc1527c55b1bfeb0da483c79495a85b))
* **accounts:** keep all provider credentials in one encrypted registry and save NVIDIA keys there ([b7150eb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b7150eb7382ad4a43e7c8c8c88f9e4232dc46d1c))
* **cli:** show every provider and how to connect it in bun run account ([59a6651](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/59a66516b8e40b971a4ffa1b6beae97f1af7066c))
* **cli:** show every provider and how to connect it in bun run account ([fe7aa83](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fe7aa83b9fd07146ff5900aaf33bc3fc526cd26b))
* **desktop:** filter requests, adapt to narrow windows and manage Google accounts and API keys ([ec78dfd](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ec78dfd7f07044832146ac903332062d9da26ea9))
* **desktop:** redesign the app with a sidebar, provider logos and live provider status ([e357f56](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e357f562bca258ba91f1a41476c99535712ab508))
* **desktop:** run and stop the API from the app, including a gateway started elsewhere ([744a38c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/744a38cab12f2ac326d9dd6c1403f8ba98908027))
* **desktop:** run and stop the API from the app, including a gateway started elsewhere ([22d269b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/22d269bfe087a80712debc1bb5c1aa697bdbad89))


### Bug Fixes

* **deepseek:** embed the PoW wasm so compiled binaries can load it ([a463443](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a463443864b25d7c21e7c1c5ed3072971d6b9668))


### CI

* **desktop:** release .deb, .dmg and .exe installers with a bundled gateway ([b8f1c44](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b8f1c448ce98a3720203f721ac09e3b2d9b52ff1))
* **desktop:** release .deb, .dmg and .exe installers with a bundled gateway ([5863964](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5863964f349c48d0673d4d9d1d5536585c769bff))


### Chores

* **deps:** update Bun to 1.4.2 and read the version from package.json in CI ([dc1b5ec](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dc1b5ecac439e9a10962016a217c4a1464604c56))
* **deps:** update Bun to 1.4.2 and read the version from package.json in CI ([26da854](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/26da8545203ca24ec2b08c19f7e55451e74429cd))

## [1.9.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.8.2...v1.9.0) (2026-09-27)


### Features

* **cli:** add a model probe that lists which models answer ([94aac13](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/94aac1311b85a183869e1b0ef2d5ee653f1d441d))
* **cli:** add a model probe that lists which models answer ([0a130ea](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0a130ea3c0de066eb76c4954cc81312259a2d789))
* **models:** discover every upstream NVIDIA model and hide models missing for the account ([b81cd40](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b81cd40a92b881ab3ada92d740848b86b97335d0))
* **models:** discover every upstream NVIDIA model and hide models that are missing for the account ([06803b6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/06803b67231dd4d6682b45bca298b30eaf1f679c))
* **router:** build the auto chain from discovered models and skip routes that do not answer ([682198d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/682198da55985f4cb78ac04fb64573d4e7ededce))
* **router:** build the auto chain from discovered models and skip routes that do not answer ([38eab0b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/38eab0b0aca6cdeee4b5956bdb007d677199e55c))
* **router:** order the auto chain by measured response time instead of fixed preferences ([b16506f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b16506f03a6d8fe0fa6093f5ae853ee84b06059d))
* **router:** order the auto chain by measured response time instead of fixed preferences ([d8a43d6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d8a43d66b46201f952699a8970da7f2689800940))
* **router:** prefer the newest models of each NVIDIA family in the auto chain ([67b1628](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/67b162880afd3ae9a439d16acb7dd43b96fec533))

## [1.8.2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.8.1...v1.8.2) (2026-09-27)


### Bug Fixes

* **accounts:** keep the user info path narrowed for strict type checking ([376b74a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/376b74a1892952484270ce5c21c5fc35e0c745d8))
* **accounts:** survive site redirects while capturing a browser session ([648a32b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/648a32b2e01a6a79ade1f2f5061182b45679b09f))
* **accounts:** survive site redirects while capturing a browser session ([3affc75](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3affc75b4c75b68ff12223b0bb01c5ddbfad2e07))

## [1.8.1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.8.0...v1.8.1) (2026-09-27)


### Documentation

* **examples:** translate examples and guides to English and point them at the unified API ([fd46449](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fd4644910c7dec52c233154ab97c26adbf965541))
* **examples:** translate examples and guides to English and point them at the unified API ([aa116fe](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/aa116fe2ff2310da7aadc53b119f0c41039f073e))


### Chores

* **i18n:** translate user-facing messages in code and scripts to English ([d0598d2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d0598d2d9c9e94f87d2b9e619aaac7da5cb34e1b))

## [1.8.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.7.0...v1.8.0) (2026-09-27)


### Features

* **observability:** add request ids and Prometheus metrics ([4f83108](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4f8310846a78c593f4cfffce11c4158957939f1f))
* **observability:** add request ids and Prometheus metrics ([257d2a0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/257d2a00ac977a032b53115232e32f577825eeda))

## [1.7.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.6.0...v1.7.0) (2026-09-27)


### Features

* **desktop:** sign in to Kimi, Z.ai and Qwen web chats from the app ([f9bf4c9](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f9bf4c98f0d46c369a95ab7bbd43b7e7456b7a30))
* **desktop:** sign in to Kimi, Z.ai and Qwen web chats from the app ([a7731bf](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a7731bf634dcdb8c19ed730091f55d764ed3942d))
* **images:** add image generation and edits through the Qwen API ([03e36ff](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/03e36ffa63daee8a052ceded6fbeb6a63d96b12f))

## [1.6.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.5.0...v1.6.0) (2026-09-27)


### Features

* **router:** keep agent sessions on the provider that served them ([dec194a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dec194a9eb7445be5e13beb3985b756f295e99a6))
* **router:** keep agent sessions on the provider that served them ([6cf447a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6cf447acf74b5cf320fbcec0df8daeeefa3d2bfc))

## [1.5.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.4.0...v1.5.0) (2026-09-27)


### Features

* **responses:** stream the Responses API token by token with reasoning summaries ([c9e9462](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c9e946281a0b94a541619b92c0cddffd5e463e4c))

## [1.4.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.3.1...v1.4.0) (2026-09-27)


### Features

* **anthropic:** stream Messages token by token with thinking blocks ([e88b9a7](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e88b9a7106bc235487512efd9aed7e9b01882388))
* **anthropic:** stream Messages token by token with thinking blocks ([950f9d5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/950f9d55e9d740a457bfbd8494b497297e3243f1))


### Bug Fixes

* **status:** log chat requests once on completion, including mid-stream failures ([5610d2f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5610d2f4762ef044ae70b4d7cfd98b5239efba29))

## [1.3.1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.3.0...v1.3.1) (2026-09-27)


### Documentation

* **models:** document current models and fix agent setup fallback list ([c89d335](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c89d33511edb682de2d84f2e910f8473d21a153e))
* **models:** document current models and fix agent setup fallback list ([d5c3851](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d5c3851d2bc8d5b73cd31a38ebec6ade5531d0d2))


### Chores

* **types:** add Bun types and run tsc in CI ([23f2625](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/23f2625870dba916beacd6de19e19e19ec40a852))
* **types:** add Bun types and run tsc in CI ([7d9c697](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/7d9c6977f36fb4bf092064dfd2d2017e6aaf6c82))
* **types:** enable strict TypeScript ([e8d4aad](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e8d4aad3cee92f4c1913542e3d2c10e0f5d58c61))
* **types:** enable strict TypeScript ([1226e6c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1226e6cd359980475b650d312a85d00e84d4b56e))

## [1.3.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.2.0...v1.3.0) (2026-09-27)


### Features

* **glm:** serve glm-chat through the signed-in Z.ai web chat ([7bd5f2a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/7bd5f2a08f4ffbb01a2aa8a79e3999e2059dafd6))
* **kimi:** serve kimi-chat through the signed-in Kimi web chat ([9df8d75](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9df8d7543def411079e68e38956a39f4f65ee97c))

## [1.2.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.1.0...v1.2.0) (2026-09-27)


### Features

* **browser:** send chat prompts through the signed-in browser and stream replies ([970a002](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/970a0024e595c13a20169f51c7dbac4494b56e9b))
* **browser:** send chat prompts through the signed-in browser and stream replies ([bb6c9c6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bb6c9c69ac6ac7bb5336754ab6e373e402cf1522))
* **cli:** open sites in the browser profile for manual sign-in ([091fee2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/091fee22dcd41f65c072ae04df780c2686230b89))
* **cli:** open sites in the browser profile for manual sign-in ([c54995e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c54995e2984384a727ea3c41cdc71ff0ed7f91c2))

## [1.1.0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/compare/v1.0.0...v1.1.0) (2026-09-26)


### Features

* **accounts:** add encrypted credential store ([868246d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/868246d67527c7564fc0732e5011638cf9c9dff9))
* **accounts:** add encrypted credential store ([4bc2ed6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4bc2ed6a63f963de56f4c2d9cb1b2c06e0894469))
* **accounts:** add persistent account pool with health scoring ([f70676c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f70676c44595c204f48f3363c80b5d93341d6280))
* **accounts:** add persistent account pool with health scoring ([c1586b1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c1586b1a9cff214a80cc9172d4e706475b36164e))
* **accounts:** capture Qwen sessions after a manual browser sign-in ([3bb7078](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3bb70781205bfcb0e28db48f3aae1004a3c98a46))
* **accounts:** capture Qwen sessions after a manual browser sign-in ([e9ab529](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e9ab529bc821ce374b8aca16c18870649671c803))
* add Qwen Chat media generation endpoints ([cc40a89](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/cc40a89b14d839eeb4970ea5f72174a5c7cc4b97))
* **agents:** add cross-platform integration installer ([cf52b90](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/cf52b9084ef8ab046f561efb101ea5e2360e7bff))
* **anthropic:** add Messages API endpoint for Claude Code ([de32b1b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/de32b1b39a88997f92761a34fc02b8d921dce5a9))
* **anthropic:** add Messages API endpoint for Claude Code ([b270ff3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b270ff3c47382d632f7f2c34ddf5b21ac113b3af))
* **browser:** add persistent Google browser profile for account sign-in ([9e5aeab](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9e5aeab0c306d4bce10af315524b870fd93044c0))
* **browser:** add persistent Google browser profile for account sign-in ([ded936f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ded936ff02102a4e4bb9a11e65c75efcfab4a183))
* **cli:** add account command with hidden password prompt ([adc5ae7](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/adc5ae750a57734510d2ea6c4d6ec66c7a43464e))
* **cli:** add account command with hidden password prompt ([a4e298e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a4e298e196827b3e3dc11efa93524fb06b9df140))
* **config:** validate environment with zod schema at startup ([c196edc](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c196edc2b3a2af0bdcceff1fe9124f24e358e4c4))
* **deepseek:** add browser account menu and session storage ([d76ae9a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d76ae9a305d234a672a3e94255ec8dc0439b3b99))
* **deepseek:** add web chat provider with pow support ([458b928](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/458b928704df4fe25056687837e3b1f27027fb72))
* **deepseek:** select accounts through the shared pool with failover ([c67dca3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c67dca306da07a97664f0e50d42b4ab99c80cc8b))
* **deepseek:** select accounts through the shared pool with failover ([903a4b4](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/903a4b415fe4fc820f625c6982197cb4e6e0d197))
* **desktop:** add and remove Qwen accounts from the app ([4331efd](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4331efdf0eef433fd56db6c7cf3fae3c3dd7b5e2))
* **desktop:** add and remove Qwen accounts from the app ([0714880](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/07148800c63229801e876e319735448d8dbcd8a0))
* **desktop:** add GPUI desktop shell that starts and monitors the gateway ([fb10755](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fb10755787339373d0f775fa30004d3a43e5ef4e))
* **desktop:** show providers, accounts and recent requests ([c9ba96b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c9ba96ba859520d7f7df6931b8bfed229b0e7d1d))
* **desktop:** show providers, accounts and recent requests ([f563a0d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f563a0dec0db04bff2d94264f6d83883852512a8))
* enhance tool call JSON handling with new repair functions and tests ([b84c7bf](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b84c7bfda355ff3cafc935965fe1ccbba36e249e))
* **errors:** classify provider failures and return matching HTTP statuses ([53ba792](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/53ba79286d821ed1b30bdb0fa86baf53a74b88d5))
* **errors:** classify provider failures and return matching HTTP statuses ([4d19788](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4d19788b40f1f5156d920581f3750a6402c2c199))
* **glm:** add glm-5.2-free model and update GLM list ([e54a828](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e54a828b055bf586dc6c67af07e0b6acfbf4d254))
* harden API request handling ([50a38ed](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/50a38edcdbca5a53e9b5e0b04dd18f55f0df95fc))
* **kimi:** add web provider and unified routing ([45a6a7b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/45a6a7b0bb72dec54821d5f2a24145c6cd3c99c7))
* migrate runtime to Bun and add release automation ([f2f5777](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f2f5777deb1045f7d6effc7bf9721d7577bced2c))
* **nvidia:** add Kimi K2.6 and MiniMax M2.7 via NVIDIA API ([6f6af3e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6f6af3e0b0abae05e88bc276621ab85b440d97ea))
* **nvidia:** add NVIDIA API provider ([fca3b5a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fca3b5a86a3c43a8dd7e0db1db8ca1e0d3343885))
* **pi-agent:** expose all Qwen and DeepSeek models ([bb1165c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bb1165cef0084a0e762c0d4f3331c31ddb4d2dae))
* **pi-agent:** preserve sessions and migrate runtime to TypeScript ([6e06b6e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6e06b6e7f8ca4bf2f4e3fb85cf10a0758dea9659))
* **pi-agent:** unify Qwen and DeepSeek provider ([a32febf](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a32febf84173eba6c2418e1f67859ee60de68ccd))
* **platform:** add portable launcher and browser discovery ([d01a5ce](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d01a5ce6885b9d28bbe621fe87780f1cccb6d184))
* **providers:** add GLM, Qwen, Sapiens and StepFun provider clients ([6e36bbf](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6e36bbf69a465a2c186b512d0a7320a69942d589))
* **qwen:** route qwen models through the Qwen API proxy ([34f5999](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/34f5999320d5c365848fe888fc59d3232fdae1be))
* **qwen:** sign in through Chrome over CDP with Playwright ([dfce7e8](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dfce7e8586d2d12997f4d562c27ecb666ffb3f16))
* **qwen:** sign in through Chrome over CDP with Playwright ([1809882](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/18098824312b2daf4a434b73eff98afbb4fcd4d9))
* **qwen:** sign in with stored email and password and rotate accounts ([afde11b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/afde11be7a8c99d31248f0c1ba120bca9453917b))
* **qwen:** sign in with stored email and password and rotate accounts ([2a38e6b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2a38e6bfb8f0d850558bf4b875ce7ed4d87c09e7))
* **qwen:** track account health in the shared pool from upstream responses ([53c729e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/53c729ed3b41719e94b033c4a5a13ea9579c5248))
* **qwen:** track account health in the shared pool from upstream responses ([8bb158d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8bb158d3e486676db2639ded27e5e6cf74a20942))
* **responses:** implement Responses API gateway with tool flattening and message conversion ([f75576d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f75576d4acfe56b8b8a72ecc63ed0bc221d6e1ae))
* **responses:** serve the Responses API from the unified server with typed SSE events ([b48f37b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b48f37b8c5fdc2e09cfde902f9a9664fc1152f20))
* **responses:** serve the Responses API from the unified server with typed SSE events ([fa7bff5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fa7bff571138f938f03b2604aa90228d2cfc6c84))
* **router:** add auto model routing with fallback before first chunk ([c8cc707](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c8cc70757dbad8da02fa2bbf8cd438037b589419))
* **router:** add auto model routing with fallback before first chunk ([a12d61d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a12d61de34327701e69be366b2698d16f898fcc3))
* **status:** log requests and expose gateway status endpoint ([58ed77f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/58ed77f336566464802a7b74c53cd114d8bea508))
* **status:** log requests and expose gateway status endpoint ([6f44975](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6f4497545043605baa8bc3d458bad78ef8e36f72))
* **store:** add SQLite gateway database with migrations ([f41494f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f41494f42dfa48434a243bebd9a9b462974f2f3b))
* **store:** add SQLite gateway database with migrations ([df5649d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/df5649df1a76810907d2802df8e9d11636f2753f))
* update Qwen models and add agent demo tooling ([8d31a96](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8d31a96a7edaacc8801580929d21147a75b48917))
* Добавлена поддержка Qwen 3.5, генерация изображений и улучшена работа с OpenWebUI ([4d83ef9](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4d83ef915e3f37943f7fc367f3d16e11224ab745))


### Bug Fixes

* 401 handling ([4dc27b5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4dc27b561d807cad696607a0c9cba8c5d13cfa50))
* 401 no auth, and new session ([1a2f235](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1a2f235b74728cd9472c26c149cefe0e310d4ab1))
* Add onChunk callback support to sendMessage for JSON responses ([d88b5bf](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d88b5bf98f27095602d36783c1becff702920470))
* **browser:** wait for Chrome exit before removing the temp profile ([5941ca3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5941ca3903d0fe0a40767894335ec68de9ef3b3b))
* **ci:** keep optional chromium-bidi external in the build check ([9fe433c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9fe433c0075e298470c9e6d5d9095c628304ecf5))
* **codex:** add metadata and per-model profiles ([9b42078](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9b42078e1ea0fd3da1fb037d3c1b24b5505d8efb))
* **codex:** migrate profiles and bridge responses ([45cf296](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/45cf296df89e350aa9f53f378add5eb37bbe8d33))
* **deepseek:** make Pi Agent streaming compatible ([e9cb7e2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e9cb7e279f1245196cab45a98efae070e62c73ce))
* **deepseek:** preserve initial streamed response fragment ([78b097a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/78b097aa5db8c6a3a97c50521d7a1ba8494cc176))
* **deepseek:** read text delivered in response fragments ([d302cbe](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d302cbe643d522c9da175368764ed52a6dba836c))
* **deepseek:** read text delivered in response fragments ([b7861f2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b7861f284ae57f2d25102c581ebab6b965de0e5e))
* **deepseek:** retry empty conversational tool responses ([34c46db](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/34c46dbeaecc173379246f3f98933050eadfb470))
* **deepseek:** support browser registration and token capture ([3530eab](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3530eab09a422b8bb9f0b55ff2c06e93cea7bd7f))
* **deepseek:** use persistent system browser for google login ([8bb45ae](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8bb45aeca934a946385ceb58c0bf0c9bdcc83f9a))
* **deepseek:** validate auth page host instead of url substring ([3bbb415](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3bbb415df6eae64976c57d4095de7d5b20f6a1e8))
* **deps:** upgrade vulnerable transitive dependencies ([5b242eb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5b242eb16a10db6d4063afdb35caac77274c7823))
* **docker:** include session data and fix permissions ([56a40fc](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/56a40fce531771fd0d2853732e31d65d34dd77f0))
* **docker:** rewrite Dockerfile with proper multi-stage build ([4c3647e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4c3647e520fc8070ecd9fb31db93f4f3818cad1e))
* **docker:** run the unified API by default in compose ([23c1e48](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/23c1e482cc653a5295446171631819bc620ca78f))
* **docker:** run the unified API by default in compose ([5385645](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5385645c569d96c28b659a7b9f9854cc7f0a47b6))
* **docker:** stop baking session credentials into image ([bfd6d10](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bfd6d10820c70ef2d2621b6d900515d9bc938080))
* **docker:** strip setuid and setgid bits from runtime images ([648430e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/648430ec23109a54b171ead61fabdff08dbfe934))
* Duplicating the last message ([42fd482](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/42fd48289f8a4453ba31db5fc8b938693835463e))
* Duplicating the last message ([feff34d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/feff34db87957247ff6416c8d6b70a323c15f1b7))
* fix SyntaxError and uploading images and etc. ([6cd141a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6cd141a7d54d154bac422857f8dabf05bb361911))
* **gateway:** compare bearer tokens directly in constant time without hashing ([a15362a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a15362a0555f7c256c5ea7324a490c3599fcf3c1))
* **gateway:** compare bearer tokens via keyed HMAC instead of plain hash ([23d8c41](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/23d8c41a56ed184b2484270c95786275830ddfb7))
* **ghcr:** publish latest images from main ([bd6bdd7](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bd6bdd75a3768e78066581f32f800356b918dc69))
* **ghcr:** publish latest images from main ([4538a84](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4538a843dbfdc441c0ee7e1e36fa60dc243bd383))
* Handle JSON completion responses from Qwen API (not just SSE) ([e7f774b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e7f774b538b0640b6d857cf2edcff080bc6475e7))
* isolate chat context between conversations by default ([4c0243c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4c0243c7803fa0e6afb1ceea0a2134615c23656f))
* isolate chat context between conversations by default ([b58e045](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b58e04588cdb5d3e5ad6f5fe0f591499cd4de30d))
* **kimi:** remove auth script importing deleted account modules ([bd46332](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bd46332548e174f7d3a7a01c1d28366af2f8c515))
* midels mapping thx sqdzy ([93f332e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/93f332e93e757319fdcf61145badc495e4a5c5be))
* **nvidia:** fix provider detection and non-stream response handling ([a1732eb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/a1732eb62d459870640f206da0abad0ee134b05a))
* **nvidia:** list models from NVIDIA and replace retired DeepSeek V4 Pro ([8692c9c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8692c9c08a26069b6f937dea41c32c8ded75b64f))
* **nvidia:** list models from NVIDIA and replace retired DeepSeek V4 Pro ([7b4077e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/7b4077e6bc8c14c43424e51380b29016915217d1))
* **pi-agent:** convert simulated XML tools into real calls ([e340a45](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e340a450cccf14fb729f1a99c452dbdc3a8a8b58))
* **pi-agent:** prevent conversational shell tool calls ([735453d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/735453d8dc59408326367a49f7d4b5c154bcf1f1))
* **pi-agent:** recover DeepSeek Chinese-style tool calls ([3ea207e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3ea207e4f97497b62b364655dc006cea2f14a82b))
* **pi-agent:** require workspace inspection for code tasks ([aff88e4](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/aff88e42cd52eab90d7abff54fe6a322540018a5))
* prevent chat history path traversal ([bfb9213](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/bfb921322a944dda4c8536c12a5acf82e8fb5591))
* **qwen:** keep account emails out of sign-in errors ([d2d5890](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d2d5890259d000979bb2cc8b2ad382aafeddbca2))
* **qwen:** treat expired-token errors as auth failures and re-login ([b73e466](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b73e4666860360544238de9493ea6b536ec8eacc))
* **qwen:** treat expired-token errors as auth failures and re-login ([fcb3304](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fcb33041118d53e28082501664033f5686e30870))
* remove dead kimi accounts and fix test ([2070dca](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2070dca0b77ae45ef02a49b394f7753ae1ae1670))
* security baseline for unified API, Docker and CI ([33d5a51](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/33d5a5129db5d93f6db953684aa7400db7858a1b))
* Send JSON response content via streaming callback when Qwen returns JSON instead of SSE ([ee498a3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ee498a318aaefc0cd5b23be417816f57d57e0243))
* **sessions:** persist Pi conversations across providers ([0f9e24e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0f9e24e6558a7118f72f4bbb539d452f1fc1c8bb))
* stabilize Puppeteer page handling to prevent detached frame errors ([3fc21ea](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3fc21eaeb1599f9688b13dd7978152428637bf19))
* stabilize Puppeteer page handling to prevent detached frame errors ([0b1093e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0b1093ed28e549c00a8b45eafa708b3de7d3fa85))
* stream chunks — JSON.stringify SSE; Unicode-safe chunking (Array.from); chunkSize=512 ([0acde95](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0acde959f16d77d8251b3325039ab45ba4a81044))
* Stream json parsing ([c8d59c9](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c8d59c9cbc518214b43c90f541d3878867ba371e))
* support Hermes tool calling loop ([711e3fb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/711e3fbd22bf069cc72b63a578b0dc756577f717))
* Syntax error in chat.js (await in non-async function) + add missing MAX_FILE_SIZE import in routes.js ([af77673](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/af7767339fd0eb4309c6fd506436a1b9e28900a0))
* **tools:** recover prose-style tool calls ([79b5226](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/79b52261a9dab319df3fe8aa56f182f52c2ddbdb))
* **tools:** recover write content and fenced checks ([1f81f0d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1f81f0dc10075da5704cc69bb24e3675b20311bb))
* **unified:** add optional bearer auth, body size limit and JSON validation ([25e46c3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/25e46c36ad710c91251640431ef4158416cb4ac6))
* **unified:** emit SSE error instead of breaking stream on upstream failure ([e39dd7d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e39dd7d8af8848bf326dd47aad21187f631d88d8))
* **unified:** keep tool prompt when retrying empty tool-call responses ([40cbc53](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/40cbc53e878880580334419bec2173bc0004d636))
* Системные промпты корректно работают ([8f868dc](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8f868dc1d13d7cdae1e9df67958118338742af4e))
* удалены несуществующие модели qwen3.5-flash-2026-02-23 и qwen3.5-plus-2026-02-15 ([138100f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/138100fadd7e7be9e0d1e9d0ccd0096b72419ba3))


### Refactoring

* **cleanup:** remove dead code and legacy examples ([386e9be](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/386e9bea1452af6faaa4076324e9bfb12642ad49))
* **core:** add provider interface, registry and SSE line reader ([514713d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/514713d97c8aa310a24bb432b257d2e30fe36bf6))
* **core:** add provider interface, registry and SSE line reader ([ea5bbce](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ea5bbce84be77ef9fb8279468a3d0b0890555040))
* **core:** isolate gateway routing and session storage ([3d1d7b1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3d1d7b1ae1a7f76931ece123f3ec4acb24f4f747))
* **deepseek:** add provider adapter over web client ([1075ffa](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/1075ffa98dc2e364c917c357f6dd80231b4afc4a))
* **deepseek:** add provider adapter over web client ([638e7f7](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/638e7f760b6891a1e892f259ddf8dcecfb947400))
* **providers:** add OpenAI-compatible provider for ZenMux and NVIDIA ([558a5b4](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/558a5b41d30718ab9b31118ff49e2ef782dadf9a))
* **providers:** add OpenAI-compatible provider for ZenMux and NVIDIA ([3f3710c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3f3710c59e34a361c9b09549b53a41e0fdb5e156))
* **providers:** remove superseded ZenMux and NVIDIA clients ([ccfbd40](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ccfbd403f65e15f8cb5966def318215f287832cd))
* **qwen:** drop browserless sign-in so passwords are never hashed locally ([2850707](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2850707ce8a6f0c861fddbcf7304baa3bba8128e))
* **qwen:** sign in through Chrome over CDP instead of hashing passwords locally ([e326d13](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e326d139be10a0043dd338171b35576a7a459841))
* replace Express with Hono framework ([47f7583](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/47f7583100e7480f95f954774f636748a30d2a3d))
* **runtime:** add readiness and service healthchecks ([978c38c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/978c38c463758c066aef828641bf0c61f20ca3fc))
* streamline Dockerfile and improve multi-stage build; update dependencies and enhance README ([fbaa136](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fbaa136cd69c14f7388ba274506b37703af01956))
* **tools:** move tool-call parsing and repair into core ([f54f266](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f54f266b481eb9ef0b94394a55aceb688a9aea64))
* **tools:** move tool-call parsing and repair into core ([8df2e1e](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8df2e1e91cdd54eb84db73c18bdb2669eab99171))
* **unified:** route chat completions through provider registry ([6fbcfe1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/6fbcfe172f366d749620edb43acf20185aee52c1))
* **unified:** route chat completions through provider registry ([5c54e42](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/5c54e427644259b79b20daa355f303b0ea2553ae))
* update core server modules and API routes ([dcec453](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dcec45303762f763d90bb9daa6929838237854fd))


### Documentation

* add architecture and security review agents ([2947fb8](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2947fb8fb71a106ec48607225bd3f5c5cc98f105))
* add readme cn v ([0beb13d](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0beb13d73fb6d18eac55b59482cdebb71ff8e503))
* **agents:** document unified agent setup ([9024056](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/90240560c57840c133de10dc2ecb198008d1a510))
* clean up README structure, remove duplicates and fix API examples ([9e0ca17](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9e0ca174adca0238c377cf706980e621882e59e6))
* **deepseek:** add qwen-style startup flow ([4567327](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4567327d116eccedecfb025b041b5c0379df9b22))
* document DeepSeek web proxy and Pi setup ([ff04004](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ff040046f66b0099f4354ff8d09ab0e454fcfd2e))
* document unified provider architecture ([2ab3c06](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2ab3c069e8eed0ae62bf7eabfea0f6c85c99c9f6))
* **env:** shorten example comments ([021278f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/021278fb101a91239bf1698d6e3f6ffc61551c85))
* improve project overview and navigation ([da828fc](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/da828fc89d3e77f66cc034476683d8ecb1caad4c))
* improve project overview and navigation ([4f829f5](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/4f829f50aa5a3ee0460215a5e17d7e5e887e33dd))
* improve README and add ForgetMeAI branding ([daae39f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/daae39fde79386b8c0260582dfef5b3c2b10a1d9))
* **pi-agent:** add DeepSeek web provider setup ([75d6f05](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/75d6f051891562231a2a235851a948a9b1d3e322))
* postman ([589c3bd](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/589c3bdeeec1890020c097dfc8da96bc94d282a1))
* rebrand FreeKimiQwenDeepseekApi to FreeQwenApi ([67f3984](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/67f398414b045c76e07fcf6217a751914a6e7c3a))
* Refactored README.md ([2778b7b](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2778b7b624ae5590c9377b6be3b17053d3cc051c))
* remove stale commands and provider names ([84be517](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/84be517917c375626d00f102d82d21ab99289fac))
* translate fork docs and messages to Russian ([7edfe61](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/7edfe612bb08ac354fd5285014f5748c6294e8df))
* Upd ([d535311](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d5353119a07f9de3edbd01d16b3f293fff382b90))
* update README with final model list and clean structure ([ac9f7ef](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ac9f7efec16cc2649f9c8be2b4dc4f8fae80cb33))
* UploadFiles ([dd2d78f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dd2d78fda474fcc378492ff6bb34f41614f5354a))


### Tests

* **accounts:** skip POSIX permission check on Windows ([f00b765](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/f00b765f9ef5d8eea9c80100e0ee558011b413a4))
* **browser:** compare profile paths portably ([964a724](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/964a724bf38a454ac6143cced1932c427bfa984a))
* **gateway:** use ascii-friendly multibyte token fixture ([702cc31](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/702cc3189c06ea1f913fb1c91578225252e2d04e))
* **qwen:** run real-browser login tests only with RUN_BROWSER_TESTS=1 ([9e3b22c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/9e3b22cbababf0e204a5ac6f813b3ac35e5b4cb0))
* update tests and add setup scripts ([fecf2a1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/fecf2a114c9feb9c0f41b527a1cc3e6a2f48d62f))


### CI

* **desktop:** test the desktop app and attach binaries to releases ([411a96a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/411a96a5175d0e17ef03ea3a206004244882a9aa))
* **desktop:** test the desktop app and attach binaries to releases ([65f7d39](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/65f7d39c8f5e5eef222b5b77a666bedec316e76d))
* **ghcr:** publish separate provider images ([0b07cc0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0b07cc03f982df01c8d995b84ad6ae25ef347a71))
* ignore unfixable extract-zip advisories from puppeteer downloader ([010a3fa](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/010a3fa4eecf27979d03d3ded9a5a27d5ab6cf1c))
* **release:** publish GHCR images and configure Codex ([0b0d57f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/0b0d57f6be3937f9ac3a4b6fe6558aaf993e98b4))
* version releases with release-please and update actions ([73b1ce3](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/73b1ce33aea74269832af16b27f7661adb412fcc))
* version releases with release-please and update actions ([826ac30](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/826ac308daedcd94e3cb0cc860f1e3347f0a706d))


### Chores

* **ci:** enforce dead-code analysis ([71f0dac](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/71f0dac0cddca57a14f3b0a08958087b272e62c1))
* cleanup models, configs and Docker ([ccb3f2f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ccb3f2f82dddc65c13cfeedafd4a7daf9ed348e2))
* **cleanup:** remove dead code, unused files and scripts ([3cef342](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3cef34271183d5f02c946dd2439a0a744a199fe2))
* **config:** keep only unified server settings in the config schema ([c927c3f](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c927c3f2cd98fdb27be60806fd9accc3e40531ca))
* **config:** keep only unified server settings in the config schema ([d27c0dc](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/d27c0dc03b6288e2ed526dd2223414cc39ffc768))
* **deps:** remove unused dependencies and fix broken scripts ([508faa1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/508faa1ced750ee0f91f2b99f5e6ffacb2c9c07c))
* **docs:** remove outdated image and video generation guide ([2e26fd2](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/2e26fd26063a6df946dc375829f2d0d0025ad86d))
* gitignore session/kimi ([440a731](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/440a7311dbedf9d6be557825461e6e4b637ae735))
* **providers:** remove ZenMux providers and the standalone Kimi service ([8c88ef6](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/8c88ef6cb95da04762424b4b072f519ec96c8ac9))
* **providers:** remove ZenMux providers and the standalone Kimi service ([dd81593](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dd81593bdc333a66fbbe74b00653eb66e5c8af86))
* **qwen:** remove the legacy Puppeteer-based Qwen stack ([b919aba](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/b919aba2adfdd639436757365299dbd6a5d94dbe))
* **qwen:** remove the legacy Puppeteer-based Qwen stack ([e25ba98](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/e25ba9837f5e401b74da8b34680683fc3df7653b))
* remove dead code, update CI/CD ([3b62cfb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3b62cfb97bc5036222a28c6ad82e1c898a67d9f2))
* remove dead providers and sessions ([349960c](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/349960c2fda2f2fb3c663ecabb6650218538bda4))
* remove leftover kimi session dir ([dfa58c1](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/dfa58c1ec4a35d56b133e59cbe5863c59739abfc))
* remove non-working models from list ([c363398](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/c363398a87411e20fb22cdcb4dcfdfeb916a74b0))
* remove obsolete legacy files ([3e7653a](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/3e7653a8c5f706a8357464c9cb2cd3a1a75852ac))
* remove redundant code comments ([aa6d0eb](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/aa6d0ebc0843adfbfdeffd6d295ccf7ade6a6043))
* **repo:** add author and MIT license ([46f2e09](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/46f2e09b434a6cabc189967b12926f577b37d157))
* **repo:** establish cross-platform project standards ([ff4ebe0](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/ff4ebe040c624f308c7c47e6bbb8639ef03ec821))
* **repo:** migrate examples to TypeScript ([80e5a23](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/80e5a235181e98eec6150a244b469cb8da7b51b8))
* **repo:** use FreeKimiQwenDeepseekApi package paths ([da32989](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/da32989ba74521105672821c918b60ea91e44b99))
* update .env.example with NVIDIA key placeholder ([7613879](https://github.com/kravchenski/FreeKimiQwenDeepseekApi/commit/761387979db2e720233e1f2b4811c6ce3505ff97))
