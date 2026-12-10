import { Revalidate } from "./Revalidate";

/**
 * Put once in every page (server side): marks this render with a new id, so a page shown again
 * from the browser's short-lived copy refreshes itself in the background (see Revalidate).
 */
export function Fresh() {
  return <Revalidate id={newId()} />;
}

function newId() {
  return crypto.randomUUID();
}
