import { retry, toMerged } from "es-toolkit";
import { cleanupGitHubUrl } from "../githubSearch/cleanupGitHubUrl";
import { report } from "../heal/report";
import { jsonPersistorFactory } from "../storage/jsonFileHelper";
import { packageListFile } from "../storage/mainPackageList";
import { downloadFile } from "../utils/downloadFile";
import { stepLogger } from "../utils/logger";
import type { RnDep } from "../utils/types";

const URL = "https://raw.githubusercontent.com/react-native-community/directory/refs/heads/main/react-native-libraries.json";

const { logger, step } = stepLogger("Update React-Native Directory Package List");

const inputFile = jsonPersistorFactory<RnDep>({
    primaryKey: "githubUrl",
    path: "src/codegenPipeline/data/input-rn-packages.json",
});

export const downloadAndMergeLists = step(async () => {
    try {
        await retry(() => downloadFile(URL, inputFile.path), { retries: 3, delay: 5000 });
    } catch (error) {
        // Only new packages come from here, everything else can still be updated without it.
        logger.warn(`- ${error instanceof Error ? error.message : error}, continuing with the previous list`);
        await report("The React Native Directory could not be downloaded, so new packages were not picked up");
        return;
    }
    const newList = await inputFile.load();

    await packageListFile.update(
        newList.map((i) => toMerged(i, { origin: "directory", githubUrl: cleanupGitHubUrl(i.githubUrl) })),
        { override: false },
    );
});
