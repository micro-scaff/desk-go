/**
 * React Native 相机接口。系统相机负责取景和确认，应用不申请相册权限。
 */
#import <AVFoundation/AVFoundation.h>
#import <UIKit/UIKit.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <React/RCTUtils.h>
#import "CountPhoto.h"

/**
 * 系统相机可能通过 UIImage 的 orientation 标记旋转或镜像。
 * 先按展示方向绘制，再编码为不含原始定位元数据的预览图。
 */
static NSData *encodePreview(UIImage *image)
{
  CGFloat longest = MAX(image.size.width, image.size.height);
  if (longest <= 0) {
    return nil;
  }
  CGFloat scale = MIN(image.scale, 1600.0 / longest);
  CGSize size = CGSizeMake(round(image.size.width * scale), round(image.size.height * scale));
  if (size.width < 1 || size.height < 1) {
    return nil;
  }
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat defaultFormat];
  format.scale = 1;
  format.opaque = YES;
  format.preferredRange = UIGraphicsImageRendererFormatRangeStandard;
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:size format:format];
  return [renderer JPEGDataWithCompressionQuality:0.95 actions:^(UIGraphicsImageRendererContext *context) {
    [image drawInRect:(CGRect){CGPointZero, size}];
  }];
}

/**
 * 主队列管理唯一的相机交互，图像处理和删除在后台按顺序完成。
 */
@interface DeskGoCamera : NSObject <RCTBridgeModule, RCTInvalidating, UIImagePickerControllerDelegate, UINavigationControllerDelegate>
@end

@implementation DeskGoCamera {
  dispatch_queue_t _worker;
  CountPhoto *_photos;
  UIImagePickerController *_picker;
  RCTPromiseResolveBlock _resolve;
  RCTPromiseRejectBlock _reject;
  BOOL _closed;
}

RCT_EXPORT_MODULE(DeskGoCamera)

/**
 * 初始化本会话，不在启动时请求权限。
 */
- (instancetype)init
{
  if ((self = [super init])) {
    _worker = dispatch_queue_create("com.deskgo.camera", DISPATCH_QUEUE_SERIAL);
    _photos = [CountPhoto new];
  }
  return self;
}

/**
 * UIKit 必须在主线程上展示和关闭。
 */
- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

/**
 * 使用统一错误码，避免把系统路径或照片信息透传给界面。
 */
- (void)fail:(NSString *)code
{
  if (_reject) {
    _reject(code, @"拍摄未完成", nil);
  }
  _resolve = nil;
  _reject = nil;
}

/**
 * 权限弹窗返回后重新检查当前控制器，避免在已关闭的页面上打开相机。
 */
- (void)presentCamera
{
  if (_closed || !_resolve) {
    return;
  }
  UIViewController *presenter = RCTPresentedViewController();
  if (!presenter.view.window || presenter.isBeingDismissed ||
      ![UIImagePickerController isSourceTypeAvailable:UIImagePickerControllerSourceTypeCamera]) {
    [self fail:@"unavailable"];
    return;
  }
  _picker = [UIImagePickerController new];
  _picker.sourceType = UIImagePickerControllerSourceTypeCamera;
  _picker.modalPresentationStyle = UIModalPresentationFullScreen;
  _picker.delegate = self;
  [presenter presentViewController:_picker animated:YES completion:nil];
}

/**
 * 只响应显式拍照操作。拒绝权限与主动取消返回不同结果。
 */
RCT_EXPORT_METHOD(capture:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  if (_closed || _resolve || ![UIImagePickerController isSourceTypeAvailable:UIImagePickerControllerSourceTypeCamera]) {
    reject(@"unavailable", @"相机不可用", nil);
    return;
  }
  _resolve = [resolve copy];
  _reject = [reject copy];
  AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo];
  if (status == AVAuthorizationStatusNotDetermined) {
    [AVCaptureDevice requestAccessForMediaType:AVMediaTypeVideo completionHandler:^(BOOL allowed) {
      dispatch_async(dispatch_get_main_queue(), ^{
        if (allowed) {
          [self presentCamera];
        } else {
          [self fail:@"permission"];
        }
      });
    }];
  } else if (status == AVAuthorizationStatusAuthorized) {
    [self presentCamera];
  } else {
    [self fail:@"permission"];
  }
}

/**
 * 取消不分配文件，关闭完成后才能再次拍摄。
 */
- (void)imagePickerControllerDidCancel:(UIImagePickerController *)picker
{
  [picker dismissViewControllerAnimated:YES completion:^{
    if (self->_resolve) {
      self->_resolve(nil);
    }
    self->_picker = nil;
    self->_resolve = nil;
    self->_reject = nil;
  }];
}

/**
 * 仅在用户确认后落盘。卸载后不再创建文件或更新已失效的 Promise。
 */
- (void)imagePickerController:(UIImagePickerController *)picker
    didFinishPickingMediaWithInfo:(NSDictionary<UIImagePickerControllerInfoKey, id> *)info
{
  UIImage *image = info[UIImagePickerControllerOriginalImage];
  [picker dismissViewControllerAnimated:YES completion:^{
    self->_picker = nil;
    if (self->_closed) {
      return;
    }
    dispatch_async(self->_worker, ^{
      @autoreleasepool {
        NSData *preview = image ? encodePreview(image) : nil;
        NSString *uri = preview ? [self->_photos saveData:preview] : nil;
        dispatch_async(dispatch_get_main_queue(), ^{
          if (!uri) {
            [self fail:@"storage"];
          } else if (self->_resolve) {
            self->_resolve(uri);
            self->_resolve = nil;
            self->_reject = nil;
          }
        });
      }
    });
  }];
}

/**
 * 解码失败交给上层提示重拍，不使用零作为结果。
 */
RCT_EXPORT_METHOD(readPixels:(NSString *)uri resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(_worker, ^{
    @autoreleasepool {
      NSDictionary *pixels = [self->_photos readPixels:uri];
      if (pixels) {
        resolve(pixels);
      } else {
        reject(@"decode", @"无法读取照片", nil);
      }
    }
  });
}

/**
 * 对外统一为 release，原生方法避开 Objective-C 内存管理保留名。
 */
RCT_REMAP_METHOD(release, removePhoto:(NSString *)uri resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(_worker, ^{
    if ([self->_photos removePhoto:uri]) {
      resolve(nil);
    } else {
      reject(@"cleanup", @"临时照片清理失败", nil);
    }
  });
}

/**
 * RN 实例释放时取消相机回调，再排队清理尚未完成的编码输出。
 */
- (void)invalidate
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self->_closed = YES;
    self->_resolve = nil;
    self->_reject = nil;
    self->_picker.delegate = nil;
    [self->_picker dismissViewControllerAnimated:NO completion:nil];
    self->_picker = nil;
    dispatch_async(self->_worker, ^{
      [self->_photos clear];
    });
  });
}

@end
