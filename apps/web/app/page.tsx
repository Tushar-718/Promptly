import { redirect } from "next/navigation";

// The (app) layout sends signed-out visitors on to /login.
export default function HomePage() {
  redirect("/assistant");
}
