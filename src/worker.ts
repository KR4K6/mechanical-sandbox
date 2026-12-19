import { solve } from "./model";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ p: solve(data.p, data.count), count: data.count });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
