// Roda os testes de lógica (Luau compatível com Lua) fora do Roblox, usando fengari (Lua em JS).
// Uso: NODE_PATH=<pasta com node_modules> node tests/run.js
const fs = require('fs'), path = require('path');
const { lua, lauxlib, lualib, to_luastring } = require('fengari');
const L = lauxlib.luaL_newstate(); lualib.luaL_openlibs(L);
const root = path.join(__dirname, '..', 'src', 'shared').replace(/\\/g, '/');
const prelude = `
SHARED = "${root}/"
Color3 = { fromRGB = function(r, g, b) return { r = r, g = g, b = b } end }
local cache, real = {}, require
script = { Parent = { Config = "Config", Chart = "Chart", Rules = "Rules" } }
function require(name)
  if type(name) ~= "string" then return real(name) end
  if cache[name] then return cache[name] end
  local f = assert(loadfile(SHARED .. name .. ".luau"))
  cache[name] = f()
  return cache[name]
end
`;
const code = prelude + fs.readFileSync(path.join(__dirname, 'test_shared.lua'), 'utf8');
if (lauxlib.luaL_loadstring(L, to_luastring(code)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 0, 0) !== lua.LUA_OK) {
  console.error('FALHOU:', lua.lua_tojsstring(L, -1)); process.exit(1);
}
