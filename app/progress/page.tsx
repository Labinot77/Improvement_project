import { PAGE } from "@/constants/ui";
import { Fresh } from "@/app/components/loading/Fresh";
import { TodoView } from "./components/TodoView";

// To-do: one list for every task (non-negotiables and recurring tasks included), live progress and insights.
// The header shows at once; the streak and the board stream in when the tasks are loaded.
export default function TodosPage() {
  return (
    <div className={PAGE}>
      <TodoView />
      <Fresh />
    </div>
  );
}
