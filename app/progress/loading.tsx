import { PAGE } from "@/constants/ui";
import { Loading } from "@/app/components/loading";
import { TodoView } from "./components/TodoView";

// Shown the moment you open To-do: the same page the server then streams, with placeholders
export default function TodoLoading() {
  return (
    <Loading what="tasks" className={PAGE}>
      <TodoView loading />
    </Loading>
  );
}
