const root =
  "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/";
const shared = {
  model: root + "onnx/model_quantized.onnx",
  hash: "FBAE9257E1E05FFC727E951EF9B9C98418E6D79F1C9B6B13BD59F5C9028A1478",
  active: true,
  license: "Apache-2.0",
  version: "Web 2",
};
export const voices = [
  {
    ...shared,
    name: "Alex",
    gender: "Masculina",
    url: root + "voices/pm_alex.bin",
    sha: "0175C753F59C54E7FD5A995BEDEF0C5FF2FB67E0043DD3DCB2AE74EC2ACBEB2A",
  },
];
export type Voice = (typeof voices)[number];
