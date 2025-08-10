import React, { useState, useEffect } from 'react';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { RefreshCw, User, CreditCard, Clock, AlertCircle } from 'lucide-react';
import { toast } from './ui/use-toast';

interface AccountStatus {
  success: boolean;
  data?: {
    user_id: string;
    username: string;
    email: string;
    balance: number;
    total_usage: number;
    plan_type: string;
    plan_limit: number;
    remaining_quota: number;
    current_task_counts: number;
    expire_time?: string;
    status: 'active' | 'inactive' | 'suspended';
  };
  message?: string;
}

interface RunningHubAccountStatusProps {
  apiKey?: string;
  baseUrl?: string;
  className?: string;
}

const RunningHubAccountStatus: React.FC<RunningHubAccountStatusProps> = ({ 
  apiKey, 
  baseUrl = 'https://www.runninghub.cn',
  className = '' 
}) => {
  const [accountStatus, setAccountStatus] = useState<AccountStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [, setLastUpdated] = useState<Date | null>(null);

  const fetchAccountStatus = async () => {
    if (!apiKey) {
      console.log('[RunningHub] No API key provided');
      setAccountStatus(null);
      return;
    }

    console.log('[RunningHub] Fetching account status with API key:', apiKey?.substring(0, 10) + '...');
    console.log('[RunningHub] Base URL:', baseUrl);
    
    setLoading(true);
    try {
      const requestUrl = `${baseUrl}/uc/openapi/accountStatus`;
      console.log('[RunningHub] Request URL:', requestUrl);
      
      const requestBody = {
        apikey: apiKey
      };
      console.log('[RunningHub] Request body:', requestBody);
      
      const response = await fetch(requestUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      console.log('[RunningHub] Response status:', response.status);
      console.log('[RunningHub] Response headers:', Object.fromEntries(response.headers.entries()));
      
      const data = await response.json();
      console.log('[RunningHub] Response data:', data);
      
      // 根据API实际返回格式进行数据映射
      if (data.code === 0) {
        // 成功时，将API数据格式转换为前端期望的格式
        const mappedData = {
          success: true,
          data: {
            user_id: 'runninghub_user', // API未返回用户ID，使用默认值
            username: 'RunningHub用户', // API未返回用户名，使用默认值
            email: '', // API未返回邮箱，使用默认值
            status: 'active' as const, // API未返回状态，使用默认值
            remaining_quota: parseInt(data.data.remainCoins || '0'),
            balance: parseFloat(data.data.remainMoney) || 0,
            total_usage: 0, // API未返回总使用量，使用默认值
            plan_type: data.data.apiType || 'NORMAL',
            plan_limit: 0, // API未返回计划限制，使用默认值
            current_task_counts: parseInt(data.data.currentTaskCounts || '0'),
            currency: data.data.currency
          }
        };
        setAccountStatus(mappedData);
        console.log('[RunningHub] Account status fetched successfully:', mappedData);
      } else {
        // 失败时的处理
        const errorData = {
          success: false,
          message: data.msg || '获取账户信息失败'
        };
        setAccountStatus(errorData);
        console.log('[RunningHub] API returned error:', data.msg);
        toast({
          title: "账户状态获取失败",
          description: data.msg || "无法获取RunningHub账户信息",
          variant: "destructive"
        });
      }
      setLastUpdated(new Date());
    } catch (error) {
      console.error('[RunningHub] Failed to fetch account status:', error);
      setAccountStatus({
        success: false,
        message: '网络错误，无法连接到RunningHub服务'
      });
      toast({
        title: "连接错误",
        description: "无法连接到RunningHub服务，请检查网络连接",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccountStatus();
  }, [apiKey, baseUrl]);

  // 自动刷新（每5秒）
  useEffect(() => {
    if (!apiKey) return;
    
    const interval = setInterval(() => {
      fetchAccountStatus();
    }, 5 * 1000); // 5秒

    return () => clearInterval(interval);
  }, [apiKey, baseUrl]);

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'inactive': return 'bg-yellow-500';
      case 'suspended': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = (status?: string) => {
    switch (status) {
      case 'active': return '正常';
      case 'inactive': return '未激活';
      case 'suspended': return '已暂停';
      default: return '未知';
    }
  };

  const formatBalance = (balance?: number) => {
    if (balance === undefined) return '未知';
    return balance.toFixed(2);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '无限期';
    return new Date(dateString).toLocaleDateString('zh-CN');
  };

  if (!apiKey) {
    return (
      <Card className={`${className} border-gray-200`}>
        <CardContent className="p-3">
          <div className="flex items-center space-x-2 text-sm text-gray-500">
            <AlertCircle className="h-4 w-4" />
            <span>请配置API密钥</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (loading && !accountStatus) {
    return (
      <Card className={`${className} border-blue-200`}>
        <CardContent className="p-3">
          <div className="flex items-center space-x-2 text-sm text-blue-600">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span>获取账户信息中...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!accountStatus || !accountStatus.success) {
    return (
      <Card className={`${className} border-red-200 bg-red-50`}>
        <CardContent className="p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-sm text-red-600">
              <AlertCircle className="h-4 w-4" />
              <span>{accountStatus?.message || '获取账户信息失败'}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchAccountStatus}
              disabled={loading}
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { data } = accountStatus;

  return (
    <Card className={`${className} border-green-200 bg-gradient-to-r from-green-50 to-blue-50`}>
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {/* 状态指示器 */}
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${getStatusColor(data?.status)}`}></div>
              <span className="text-xs font-medium text-gray-700">
                {getStatusText(data?.status)}
              </span>
            </div>

            {/* 用户信息 */}
            <div className="flex items-center space-x-1 text-sm">
              <User className="h-3 w-3 text-gray-500" />
              <span className="text-gray-600 text-xs">{data?.username || '未知用户'}</span>
            </div>

            {/* 余额信息 */}
            <div className="flex items-center space-x-1 text-sm">
              <CreditCard className="h-3 w-3 text-green-600" />
              <span className="text-green-700 font-medium text-xs">
                ¥{formatBalance(data?.balance)}
              </span>
            </div>

            {/* 套餐信息 */}
            <Badge variant="outline" className="text-xs px-2 py-0.5">
              {data?.plan_type || '免费版'}
            </Badge>

            {/* 剩余配额 */}
            {data?.remaining_quota !== undefined && (
              <div className="flex items-center space-x-1 text-sm">
                <span className="text-gray-600 text-xs">剩余:</span>
                <span className="text-blue-700 font-medium text-xs">
                  {data.remaining_quota}
                </span>
              </div>
            )}

            {/* 当前任务数 */}
            {data?.current_task_counts !== undefined && (
              <div className="flex items-center space-x-1 text-sm">
                <span className="text-gray-600 text-xs">任务:</span>
                <span className="text-purple-700 font-medium text-xs">
                  {data.current_task_counts}
                </span>
              </div>
            )}

            {/* 到期时间 */}
            {data?.expire_time && (
              <div className="flex items-center space-x-1 text-sm">
                <Clock className="h-3 w-3 text-orange-500" />
                <span className="text-orange-700 text-xs">
                  {formatDate(data.expire_time)}
                </span>
              </div>
            )}
          </div>

          {/* 刷新按钮 */}
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchAccountStatus}
              disabled={loading}
              className="h-6 w-6 p-0"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default RunningHubAccountStatus;