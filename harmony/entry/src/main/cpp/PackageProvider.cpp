/**
 * 在模板生成的原生包之外装配本地计数相机。
 */
#include "RNOH/PackageProvider.h"
#include "DeskGoCameraPackage.h"
#include "RNOHPackagesFactory.h"
#include "generated/RNOHGeneratedPackage.h"

using namespace rnoh;

/**
 * 自动链接与代码生成保留框架包，应用相机独立注册。
 */
std::vector<std::shared_ptr<Package>> PackageProvider::getPackages(Package::Context ctx) {
  auto packages = createRNOHPackages(ctx);
  packages.push_back(std::make_shared<RNOHGeneratedPackage>(ctx));
  packages.push_back(std::make_shared<DeskGoCameraPackage>(ctx));
  return packages;
}
