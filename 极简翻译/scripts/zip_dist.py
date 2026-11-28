"""把 dist 目录打包成 zip，条目路径统一用正斜杠。

Edge/Chrome 加载 zip 时按正斜杠查找文件；Windows 自带的 Compress-Archive
写入的是反斜杠路径（icons\\icon16.png），会导致 "Couldn't load icon" 错误。
zipfile 的 arcname 用 os.sep 替换后显式转正斜杠，避免此问题。
"""

import os
import sys
import zipfile


def main():
    if len(sys.argv) != 3:
        print("用法: python zip_dist.py <源目录> <目标zip>")
        sys.exit(1)

    source, target = sys.argv[1], sys.argv[2]
    if not os.path.isdir(source):
        print(f"源目录不存在: {source}")
        sys.exit(1)

    count = 0
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for root, _dirs, files in os.walk(source):
            for name in sorted(files):
                full_path = os.path.join(root, name)
                arcname = os.path.relpath(full_path, source).replace(os.sep, "/")
                archive.write(full_path, arcname)
                count += 1

    print(f"[zip] 已打包 {count} 个文件 -> {target}")


if __name__ == "__main__":
    main()
