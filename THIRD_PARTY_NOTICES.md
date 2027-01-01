# Third-party notices

## Three.js 0.188.0 (r188)

The local distribution includes the ES modules from `build/three.module.js`
and `build/three.core.js`. They were minified offline with esbuild 0.27.1
and the relative core import was updated to match the new filename.
`examples/jsm/controls/OrbitControls.js` is included unchanged.

All three files are in `vendor/three/`. The upstream license is reproduced
below and in [vendor/three/LICENSE](vendor/three/LICENSE).

The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## WebSpatial Core SDK 2.0.0

`@webspatial/core-sdk` comes from the npm registry. Its published ES modules
were bundled offline with esbuild 0.27.1 so that browsers can load them through
the import map. The code is otherwise unmodified.

- `vendor/webspatial/core-sdk.js` is the package entry point.
- `vendor/webspatial/install-polyfills.js` is the `install-polyfills` entry point.
- `vendor/webspatial/shared.js` holds the code both of them use.

Source: https://github.com/webspatial/webspatial-sdk. The upstream license is
reproduced below and in [vendor/webspatial/LICENSE](vendor/webspatial/LICENSE).

MIT License

Copyright (c) 2024 Spatial Web

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
