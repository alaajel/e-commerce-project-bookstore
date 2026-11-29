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
