# Third-party software

IamBoss uses [ccusage](https://github.com/ccusage/ccusage) to read Codex usage on the local computer. The current version is pinned to **20.1.4** in `package.json` and `package-lock.json`. The portable build includes the matching native CLI from the official platform package. Its MIT license and copyright notice are included in `runtime/CCUSAGE-LICENSE.txt`.

Portable builds include the official [Node.js 24.24.0 runtime](https://nodejs.org/en/download/archive/v24.24.0) and its bundled license notices in `runtime/NODE-LICENSE.txt`. The build script checks the runtime against the [release checksums](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt) and ccusage against the npm integrity values in the lockfile.

Git and Codex are separate applications. They are not distributed in the ZIP. IamBoss is an independent project. Product names and logos identify compatible tools and services. The licenses of the components above apply to their respective software.
