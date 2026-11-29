// 새로 배포하면 예전 화면이 가리키던 조각 파일(assets/xxx-해시.js)이 사라져 'Failed to fetch dynamically imported module' 이 난다.
// 그럴 땐 한 번만 새로고침해 새 파일을 받는다(무한 새로고침 방지: 10초 안에 두 번은 안 함).
import { lazy, type ComponentType } from "react";

const KEY = "ant:chunk-reload";
export function lazyRetry<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((e: unknown) => {
      const last = Number(sessionStorage.getItem(KEY) || 0);
      if (Date.now() - last > 10_000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        location.reload();
        return new Promise<{ default: T }>(() => {}); // 새로고침될 때까지 기다림
      }
      throw e;
    }),
  );
}
