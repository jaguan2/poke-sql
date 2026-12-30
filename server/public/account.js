const el = selector => document.querySelector(selector);
const password = el("#password");
let register = false;
async function request(path, body) {
  let response, data;
  try {
    response = await fetch("/api/" + path, body ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    } : {});
    data = await response.json();
  } catch {
    throw Error("Couldn’t reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw Error(data.error);
  return data;
}
function reveal(visible) {
  password.type = visible ? "text" : "password";
  el("#reveal").setAttribute("aria-label", visible ? "Hide password" : "Show password");
}
function mode() {
  el("#problem").textContent = "";
  el("#title").textContent = register ? "Create an account" : "Welcome back";
  el("#intro").textContent = register ? "Choose a trainer name for this server." : "Sign in to your PokéSQL account.";
  document.title = (register ? "Create account" : "Sign in") + " · PokéSQL";
  el("#submit").textContent = register ? "Register" : "Sign in";
  el("#switch span").textContent = register ? "Already have an account?" : "New to PokéSQL?";
  el("#toggle").textContent = register ? "Sign in" : "Create account";
  password.autocomplete = register ? "new-password" : "current-password";
  password.placeholder = register ? "Create a password" : "Enter your password";
  for (const [id, help] of [["username", "name-help"], ["password", "password-help"]]) {
    el("#" + help).hidden = !register;
    if (register) el("#" + id).setAttribute("aria-describedby", help);
    else el("#" + id).removeAttribute("aria-describedby");
  }
}
el("#reveal").onclick = () => reveal(password.type === "password");
el("#toggle").onclick = () => {
  register = !register;
  password.value = "";
  reveal(false);
  mode();
  el("#username").focus();
};
el("#retry").onclick = () => location.reload();
el("form").onsubmit = async event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  reveal(false);
  el("#problem").textContent = "";
  el("#submit").disabled = el("#toggle").disabled = true;
  el("#submit").textContent = register ? "Creating account…" : "Signing in…";
  try {
    await request(register ? "register" : "login", fields);
    location.replace("/");
  } catch (error) {
    mode();
    el("#problem").textContent = error.message;
    el("#submit").disabled = el("#toggle").disabled = false;
  }
};
el("#logout").onclick = async () => {
  el("#logout").disabled = true;
  try {
    await request("logout", {});
    location.replace("/account");
  } catch (error) {
    el("#problem").textContent = error.message;
    el("#logout").disabled = false;
  }
};

const towns = [
  ["Kanto", "Pallet Town", "kanto/pallet-town"],
  ["Johto", "New Bark Town", "johto/new-bark-town"],
  ["Hoenn", "Littleroot Town", "hoenn/littleroot-town"],
];
let current = 0;
function changeTown(step) {
  current = (current + step + towns.length) % towns.length;
  const [region, town, map] = towns[current];
  el("#region").textContent = region;
  el("#town").textContent = town;
  el("aside").style.setProperty("--map", "url(/safari/" + map + ".png)");
}
el("#prev").onclick = () => changeTown(-1);
el("#next").onclick = () => changeTown(1);

async function load() {
  const { user, signup } = await request("session");
  if (!user) {
    mode();
    el("form").hidden = false;
    el("#switch").hidden = !signup;
    return;
  }
  el("#title").textContent = user.username;
  el("#intro").textContent = user.role === "admin" ? "Administrator" : "Trainer";
  el("#signed").hidden = false;
  if (user.role === "admin") location.reload();
}
load().catch(error => {
  if (el("#signed").hidden) el("#title").textContent = "Couldn’t load account";
  el("#problem").textContent = error.message;
  el("#retry").hidden = false;
});
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
