/**
 * 为 ArkTS 相机声明 RNOH 异步方法和参数数量，保持两侧注册名称一致。
 */
#pragma once

#include "RNOH/ArkTSTurboModule.h"
#include "RNOH/Package.h"

namespace rnoh {

/**
 * C++ 只负责转发调用，图像与临时文件由 ArkTS 管理。
 */
class DeskGoCameraModule final : public ArkTSTurboModule {
 public:
  /**
   * 参数个数不包含 Promise，拍照由系统完成确认。
   */
  explicit DeskGoCameraModule(Context ctx) : ArkTSTurboModule(ctx, "DeskGoCamera") {
    methodMap_ = {
        ARK_ASYNC_METHOD_METADATA(capture, 0),
        ARK_ASYNC_METHOD_METADATA(readPixels, 1),
        ARK_ASYNC_METHOD_METADATA(release, 1),
    };
  }
};

/**
 * 仅响应计数相机的查询，保留其他包的初始化顺序。
 */
class DeskGoCameraFactory final : public TurboModuleFactoryDelegate {
 public:
  /**
   * 使用 RNOH 提供的实例上下文连接 UI 线程的模块。
   */
  SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
    if (name == "DeskGoCamera") {
      return std::make_shared<DeskGoCameraModule>(ctx);
    }
    return nullptr;
  }
};

/**
 * 将相机注册到当前应用的原生包列表。
 */
class DeskGoCameraPackage final : public Package {
 public:
  using Package::Package;

  /**
   * 由 RNOH 接管工厂的生命周期。
   */
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<DeskGoCameraFactory>();
  }
};

}
