const cli = new URL("./index.ts", import.meta.url).href;

Deno.test("init refuses to overwrite VERSION without committing or tagging", async () => {
  const cwd = await Deno.makeTempDir();
  const env = {
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.org",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.org",
  };
  const run = (cmd: string, args: string[]) =>
    new Deno.Command(cmd, { cwd, env, args }).outputSync();
  const git = (...args: string[]) => {
    const result = run("git", args);
    if (!result.success) {
      throw new Error(new TextDecoder().decode(result.stderr));
    }
    return new TextDecoder().decode(result.stdout);
  };
  const version = (...args: string[]) =>
    run(Deno.execPath(), [
      "run",
      "--no-lock",
      "--allow-read",
      "--allow-write",
      "--allow-run=git",
      cli,
      ...args,
    ]);

  try {
    git("init");
    if (!version("init", "0.1.0").success) {
      throw new Error("initial init failed");
    }
    const history = git("log", "--oneline");
    const tags = git("tag");
    const result = version("init");
    if (
      result.success ||
      !new TextDecoder().decode(result.stderr).includes(
        "VERSION already exists",
      )
    ) {
      throw new Error("expected an existing VERSION error");
    }
    if (
      await Deno.readTextFile(cwd + "/VERSION") !== "0.1.0" ||
      git("log", "--oneline") !== history || git("tag") !== tags
    ) {
      throw new Error("init changed the file or Git history");
    }
    if (
      !version("set", "0.2.0").success ||
      await Deno.readTextFile(cwd + "/VERSION") !== "0.2.0"
    ) {
      throw new Error("set should still update VERSION");
    }
    if (
      !version("patch").success ||
      await Deno.readTextFile(cwd + "/VERSION") !== "0.2.1"
    ) {
      throw new Error("patch should still increment VERSION");
    }
  } finally {
    await Deno.remove(cwd, { recursive: true });
  }
});
