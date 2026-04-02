/**
 * 设备管理器
 * 管理设备发现、配对、黑名单等
 */

import { v4 as uuidv4 } from 'uuid';
import type { Device } from '../types/index.js';
import { HTTPClient } from '../protocol/index.js';

export class DeviceManager {
  private devices: Map<string, Device> = new Map();
  private pairedDevices: Set<string> = new Set();
  private blockedDevices: Set<string> = new Set();
  private httpClient: HTTPClient;
  private myDeviceId: string;
  private myDeviceName: string;

  constructor(myDeviceId: string, myDeviceName: string) {
    this.myDeviceId = myDeviceId;
    this.myDeviceName = myDeviceName;
    this.httpClient = new HTTPClient();
  }

  /**
   * 添加或更新设备
   */
  addOrUpdateDevice(device: Device): void {
    const existingDevice = this.devices.get(device.id);

    if (existingDevice) {
      // 更新设备信息
      this.devices.set(device.id, {
        ...existingDevice,
        ...device,
        lastSeen: Date.now(),
        online: true,
        paired: this.pairedDevices.has(device.id),
      });
    } else {
      // 添加新设备
      this.devices.set(device.id, {
        ...device,
        paired: this.pairedDevices.has(device.id),
        online: true,
      });
    }
  }

  /**
   * 获取设备
   */
  getDevice(deviceId: string): Device | undefined {
    return this.devices.get(deviceId);
  }

  /**
   * 获取所有设备
   */
  getAllDevices(): Device[] {
    return Array.from(this.devices.values());
  }

  /**
   * 获取在线设备
   */
  getOnlineDevices(): Device[] {
    return this.getAllDevices().filter((d) => d.online);
  }

  /**
   * 获取已配对设备
   */
  getPairedDevices(): Device[] {
    return this.getAllDevices().filter((d) => d.paired);
  }

  /**
   * 配对设备
   */
  async pairDevice(deviceId: string): Promise<boolean> {
    const device = this.devices.get(deviceId);
    if (!device) {
      throw new Error(`Device ${deviceId} not found`);
    }

    if (this.blockedDevices.has(deviceId)) {
      throw new Error(`Device ${deviceId} is blocked`);
    }

    // 尝试握手 (ping 返回 Device | null)
    const result = await this.httpClient.ping(device, this.myDeviceId, this.myDeviceName);

    if (result) {
      this.pairedDevices.add(deviceId);
      device.paired = true;
      this.devices.set(deviceId, device);
      return true;
    }

    return false;
  }

  /**
   * 取消配对
   */
  unpairDevice(deviceId: string): void {
    this.pairedDevices.delete(deviceId);
    const device = this.devices.get(deviceId);
    if (device) {
      device.paired = false;
      this.devices.set(deviceId, device);
    }
  }

  /**
   * 拉黑设备
   */
  blockDevice(deviceId: string): void {
    this.blockedDevices.add(deviceId);
    this.unpairDevice(deviceId);
  }

  /**
   * 解除拉黑
   */
  unblockDevice(deviceId: string): void {
    this.blockedDevices.delete(deviceId);
  }

  /**
   * 检查设备是否被拉黑
   */
  isBlocked(deviceId: string): boolean {
    return this.blockedDevices.has(deviceId);
  }

  /**
   * 检查设备是否已配对
   */
  isPaired(deviceId: string): boolean {
    return this.pairedDevices.has(deviceId);
  }

  /**
   * 移除设备
   */
  removeDevice(deviceId: string): void {
    this.devices.delete(deviceId);
    this.pairedDevices.delete(deviceId);
    this.blockedDevices.delete(deviceId);
  }

  /**
   * 清除所有设备
   */
  clearDevices(): void {
    this.devices.clear();
    // 保留配对和黑名单信息
  }

  /**
   * 设置设备离线
   */
  setDeviceOffline(deviceId: string): void {
    const device = this.devices.get(deviceId);
    if (device) {
      device.online = false;
      this.devices.set(deviceId, device);
    }
  }

  /**
   * 检查设备是否在线
   */
  async checkDeviceOnline(deviceId: string): Promise<boolean> {
    const device = this.devices.get(deviceId);
    if (!device) {
      return false;
    }

    const online = await this.httpClient.checkOnline(device);
    device.online = online;
    device.lastSeen = online ? Date.now() : device.lastSeen;
    this.devices.set(deviceId, device);

    return online;
  }

  /**
   * 获取配对设备 ID 列表
   */
  getPairedDeviceIds(): string[] {
    return Array.from(this.pairedDevices);
  }

  /**
   * 获取黑名单设备 ID 列表
   */
  getBlockedDeviceIds(): string[] {
    return Array.from(this.blockedDevices);
  }
}
