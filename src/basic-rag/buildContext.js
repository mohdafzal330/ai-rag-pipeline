
export const buildContext = (retrievedChunks) => {
    let context = "";
    retrievedChunks.forEach((chunk) => {
        const { text, filePath, paragraphIndex } = chunk.payload;
        context += 'File: ' + filePath + ' - Paragraph Index: ' + paragraphIndex + ' - ' + text + '\n\n';
    });
    return context;
};
