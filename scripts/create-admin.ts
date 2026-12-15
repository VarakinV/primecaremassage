import "dotenv/config";

import readline from "node:readline";
import { Writable } from "node:stream";

import { prisma } from "../src/lib/db/prisma";
import { createAdminAccount } from "../src/lib/modules/users/create-admin";

function createTerminal() {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding);
      callback();
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });

  function ask(question: string, options: { hidden?: boolean } = {}) {
    return new Promise<string>((resolve) => {
      process.stdout.write(question);
      muted = options.hidden === true;
      rl.question("", (answer) => {
        muted = false;
        if (options.hidden) process.stdout.write("\n");
        resolve(answer);
      });
    });
  }

  return { ask, close: () => rl.close() };
}

async function main() {
  console.log("PrimeCare admin bootstrap");
  console.log(
    "Type each answer, then press Enter. The password is hidden: nothing appears while you type, not even dots.",
  );
  console.log("");

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(
      "This terminal is not interactive, so the password cannot be hidden. Open a separate PowerShell window and run the command there.",
    );
  }

  const terminal = createTerminal();
  try {
    const email = await terminal.ask("Admin email: ");
    const firstName = await terminal.ask("First name: ");
    const lastName = await terminal.ask("Last name: ");
    const password = await terminal.ask("Password (hidden, at least 12 characters): ", { hidden: true });
    const confirmation = await terminal.ask("Confirm password (hidden): ", { hidden: true });

    if (password !== confirmation) {
      throw new Error("Passwords do not match");
    }

    const admin = await createAdminAccount({ email, firstName, lastName, password });
    console.log(`Admin account created for ${admin.email}. Sign in at /login.`);
  } finally {
    terminal.close();
  }
}

main()
  .catch((error: unknown) => {
    console.error(
      `Admin creation failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
