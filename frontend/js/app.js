async function init() {
  const status = document.getElementById("status");
  try {
    await API.health();
    status.textContent = "Server connected.";
    const langs = await API.languages();
    const box = document.getElementById("langs");
    langs.forEach((l) => {
      const b = document.createElement("button");
      b.className = "lang";
      b.textContent = l.name;
      b.onclick = () => alert("Quiz screen coming next: " + l.english);
      box.appendChild(b);
    });
  } catch (e) {
    status.textContent = "Cannot reach the server. Is the backend running?";
  }
}
init();
