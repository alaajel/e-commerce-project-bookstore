pages.login = () => $("#f").onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: $("#email").value.trim(), password: $("#pw").value });
  if (error) return note("#msg", error.message, 1);
  const n = param("next");
  location.href = /^[\w-]+\.html$/.test(n) ? n : "products.html";
};

pages.register = () => $("#f").onsubmit = async e => {
  e.preventDefault();
  const name = $("#name").value.trim(), pw = $("#pw").value;
  if (name.length < 2 || pw.length < 8) return note("#msg", "Enter your name and a password of at least 8 characters.", 1);
  const { data, error } = await db.auth.signUp({ email: $("#email").value.trim(), password: pw, options: { data: { full_name: name }, emailRedirectTo: new URL("login.html", location.href).href } });
  if (error) return note("#msg", error.message, 1);
  data.session ? location.href = "products.html" : note("#msg", "Account created. Check your email to confirm, then log in.");
};

pages.forgot = () => $("#f").onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.resetPasswordForEmail($("#email").value.trim(), { redirectTo: new URL("reset.html", location.href).href });
  error ? note("#msg", error.message, 1) : note("#msg", "If that email has an account, a reset link has been sent.");
};

pages.reset = () => {
  if (!session) return note("#msg", "Open this page from the link in your reset email.", 1);
  $("#f").hidden = false;
  $("#f").onsubmit = async e => {
    e.preventDefault();
    if ($("#pw").value.length < 8) return note("#msg", "Password must be at least 8 characters.", 1);
    if ($("#pw").value !== $("#pw2").value) return note("#msg", "Passwords do not match.", 1);
    const { error } = await db.auth.updateUser({ password: $("#pw").value });
    if (error) return note("#msg", error.message, 1);
    note("#msg", "Password updated. Redirecting to login...");
    await db.auth.signOut();
    setTimeout(() => location.href = "login.html", 1500);
  };
};
