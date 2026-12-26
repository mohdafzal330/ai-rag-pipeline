import { readFile } from "fs/promises";

export async function getDocs(filePath) {
    const data = await readFile(filePath, "utf-8");
    return data;
}
