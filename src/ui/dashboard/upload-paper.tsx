"use client";

import { useState } from "react";
import { Spin, Upload, message } from "antd";
import type { UploadFile, UploadProps } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
/**
 * 论文上传组件
 *
 * 提供用户上传PDF论文的功能界面，包含拖拽上传区域和上传状态提示
 * 处理文件验证、上传进度和完成后的导航逻辑
 */
const { Dragger } = Upload;
/**
 * 论文上传组件
 *
 * @returns 渲染拖拽上传区域的组件，处理PDF文件上传
 */
function UploadPaper() {
  // 上传文件列表状态
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  // 上传中状态
  const [uploading, setUploading] = useState(false);
  const router = useRouter();
  // 上传组件配置
  const uploadProps: UploadProps = {
    name: "file",
    multiple: false,
    accept: ".pdf",
    fileList,
    disabled: uploading,
    // 自定义上传请求处理
    customRequest: async (options) => {
      const { onSuccess, onError } = options;
      const file = options.file as File;
      try {
        setUploading(true);
        // 创建FormData对象
        const formData = new FormData();
        formData.append("file", file);
        // 手动发送请求
        const response = await fetch("/api/upload-paper", {
          method: "POST",
          body: formData,
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Upload failed");
        }
        // 调用成功回调
        if (onSuccess) {
          onSuccess(data);
        }
        // 处理成功响应
        if (data.success && data.paperId) {
          message.success(`${file.name} file uploaded successfully.`);
          // 重定向到Q&A页面，传入文件路径和ID
          router.push(
            `/Q&A?paperId=${data.paperId}&filePath=${encodeURIComponent(data.filePath || "")}&fileName=${encodeURIComponent(file.name)}`,
          );
        }
      } catch (error) {
        console.error("Upload error:", error);
        if (onError) {
          onError(error as Error);
        }
        message.error(`${file.name} file upload failed: ${(error as Error).message}`);
      } finally {
        setUploading(false);
      }
    },
    // 文件列表变化处理，保留最新的一个文件
    onChange(info) {
      // 只保留最新的文件
      setFileList(info.fileList.slice(-1));
    },
    // 上传前验证文件类型
    beforeUpload(file) {
      const isPdf = file.type === "application/pdf";
      if (!isPdf) {
        message.error("You can only upload PDF files!");
        return Upload.LIST_IGNORE;
      }
      if (fileList.length > 0) {
        message.warning("Uploading a new file will replace the previous one.");
      }
      return isPdf;
    },
  };
  return (
    <div className="bg-white shadow-md rounded-lg p-6 mb-8 w-full mx-auto">
      <h2 className="text-2xl font-semibold mb-4">Upload Paper</h2>
      <Dragger {...uploadProps} className="mb-6 bg-gray-50 border-gray-300 rounded-lg">
        <p className="ant-upload-drag-icon flex justify-center">
          <InboxOutlined />
        </p>
        <p className="ant-upload-text">Click or drag paper to this area to upload</p>
        <p className="ant-upload-hint">Support for a single upload. Please upload PDF files.</p>
      </Dragger>
      {uploading && (
        <div className="text-center mt-4">
          <Spin tip="Uploading... Please wait" />
          <p className="mt-2 text-gray-500">Please do not close this page during upload</p>
        </div>
      )}
    </div>
  );
}
export default UploadPaper;
